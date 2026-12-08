import * as THREE from 'three';
import { FullScreenQuad, Pass } from 'three/examples/jsm/postprocessing/Pass.js';
import type { DofConfig } from '../config/dofConfig';

// Gather from the linear HDR color buffer using the same opaque depth as GTAO.
// A single depth layer cannot describe a refracted ray, so clear shells take the
// depth of the opaque surface seen through them. Their rendered color is preserved.
const fragmentShader = /* glsl */ `
  #include <packing>

  varying vec2 vUv;
  uniform sampler2D tColor;
  uniform sampler2D tDepth;
  uniform vec2 uTexelSize;
  uniform vec2 uKernel[SAMPLES];
  uniform float uNear;
  uniform float uFar;
  uniform float uFocusDepth;
  uniform float uCocFactor;
  uniform float uMaxRadius;
  uniform float uDeadzone;
  uniform vec2 uLayerScale;
  uniform int uDebugMode;

  float viewDepth( vec2 uv ) {
    // Both inputs are render targets without mipmaps. Use explicit LOD so
    // sampling in the depth-dependent gather does not require derivatives.
    float depth = textureLod( tDepth, uv, 0.0 ).r;
    return -perspectiveDepthToViewZ( depth, uNear, uFar );
  }

  void main() {
    float z = viewDepth( vUv );

    if ( uDebugMode == 1 ) {
      float depthShade = 1.0 - smoothstep( 0.35, 3.2, z );
      gl_FragColor = vec4( vec3( depthShade ), 1.0 );
      return;
    }

    vec4 center = texelFetch( tColor, ivec2( gl_FragCoord.xy ), 0 );
    float dz = z - uFocusDepth;
    float distanceFromBand = max( abs( dz ) - uDeadzone, 0.0 );
    if ( uDebugMode == 2 ) {
      vec3 focused = vec3( 0.18, 0.95, 0.38 );
      vec3 nearTint = vec3( 1.0, 0.45, 0.12 );
      vec3 farTint = vec3( 0.16, 0.55, 1.0 );
      vec3 tint = mix( focused, dz < 0.0 ? nearTint : farTint,
                       smoothstep( 0.0, 0.18, distanceFromBand ) );
      gl_FragColor = vec4( mix( center.rgb, tint, 0.42 ), center.a );
      return;
    }

    float layerScale = dz < 0.0 ? uLayerScale.x : uLayerScale.y;
    float radius = min( uCocFactor * ( distanceFromBand / z ) * layerScale, uMaxRadius );
    if ( radius < 0.45 ) {
      gl_FragColor = center;
      return;
    }

    // Keep samples on the same surface near depth discontinuities. In-focus
    // pixels above retain the original MSAA color at monitor and prop edges.
    vec3 color = center.rgb;
    float weightSum = 1.0;
    vec2 extent = radius * uTexelSize;
    float depthTolerance = 0.015 + 0.02 * z;
    for ( int i = 0; i < SAMPLES; i++ ) {
      vec2 uv = vUv + uKernel[i] * extent;
      float depthDelta = abs( viewDepth( uv ) - z );
      float weight = 1.0 - smoothstep( 0.005, depthTolerance, depthDelta );
      if ( weight > 0.0 ) {
        color += textureLod( tColor, uv, 0.0 ).rgb * weight;
        weightSum += weight;
      }
    }

    // Fade in subpixel softening and keep a normalized, unbiased HDR average.
    float strength = smoothstep( 0.45, 1.25, radius );
    gl_FragColor = vec4( mix( center.rgb, color / weightSum, strength ), center.a );
  }
`;

export class WorkspaceDOFPass extends Pass {
  private readonly material = new THREE.ShaderMaterial({
    defines: { SAMPLES: 24 },
    uniforms: {
      tColor: { value: null as THREE.Texture | null },
      tDepth: { value: null as THREE.DepthTexture | null },
      uTexelSize: { value: new THREE.Vector2() },
      uKernel: { value: [] as THREE.Vector2[] },
      uNear: { value: 0 },
      uFar: { value: 0 },
      uFocusDepth: { value: 0 },
      uCocFactor: { value: 0 },
      uMaxRadius: { value: 0 },
      uDeadzone: { value: 0 },
      uLayerScale: { value: new THREE.Vector2() },
      uDebugMode: { value: 0 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 );
      }
    `,
    fragmentShader,
    depthTest: false,
    depthWrite: false,
    blending: THREE.NoBlending,
    toneMapped: false,
  });
  private readonly quad = new FullScreenQuad(this.material);
  private height = 1;

  constructor(depthTexture: THREE.DepthTexture | null) {
    super();
    this.material.uniforms.tDepth.value = depthTexture;
  }

  public update(camera: THREE.PerspectiveCamera, focusDepthM: number, config: DofConfig): void {
    const uniforms = this.material.uniforms;
    const focalLengthM = config.focalLengthMm / 1000;
    const focus = Math.max(focusDepthM, focalLengthM + 0.001);
    // Thin lens diameter on sensor: f² × |z − focus| / (N × (focus − f) × z).
    // Projection Y = 2f / sensor height. Convert sensor diameter to a radius
    // in drawing-buffer pixels using the active projection, including resize.
    uniforms.uCocFactor.value = focalLengthM * camera.projectionMatrix.elements[5] * this.height /
      (4 * config.fStop * (focus - focalLengthM));
    uniforms.uNear.value = camera.near;
    uniforms.uFar.value = camera.far;
    uniforms.uFocusDepth.value = focus;
    uniforms.uMaxRadius.value = config.maxBlurPx * this.height / 1080;
    uniforms.uDeadzone.value = config.focusDeadzoneM;
    uniforms.uLayerScale.value.set(config.foregroundBlurScale, config.backgroundBlurScale);
    uniforms.uDebugMode.value = config.debugView === 'depth' ? 1 : config.debugView === 'focus-plane' ? 2 : 0;

    if (uniforms.uKernel.value.length !== config.samples) {
      const goldenAngle = Math.PI * (3 - Math.sqrt(5));
      uniforms.uKernel.value = Array.from({ length: config.samples }, (_, index) => {
        const radius = Math.sqrt((index + 0.5) / config.samples);
        const angle = index * goldenAngle;
        return new THREE.Vector2(Math.cos(angle) * radius, Math.sin(angle) * radius);
      });
      this.material.defines.SAMPLES = config.samples;
      this.material.needsUpdate = true;
    }
  }

  public override setSize(width: number, height: number): void {
    this.height = Math.max(1, height);
    this.material.uniforms.uTexelSize.value.set(1 / Math.max(1, width), 1 / this.height);
  }

  public override render(
    renderer: THREE.WebGLRenderer,
    writeBuffer: THREE.WebGLRenderTarget,
    readBuffer: THREE.WebGLRenderTarget,
  ): void {
    this.material.uniforms.tColor.value = readBuffer.texture;
    renderer.setRenderTarget(this.renderToScreen ? null : writeBuffer);
    this.quad.render(renderer);
  }

  public override dispose(): void {
    this.material.dispose();
    this.quad.dispose();
  }
}
