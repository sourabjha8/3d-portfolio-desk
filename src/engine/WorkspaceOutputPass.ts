import * as THREE from 'three';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import type { VisualConfig } from '../config/visualConfig';

const visualShader = /* glsl */ `
  uniform sampler2D uOpaqueDepth;
  uniform vec2 uTexelSize;
  uniform vec2 uClip;
  uniform float uEdgeStrength;
  uniform bool uGradeEnabled;
  uniform float uContrast;
  uniform float uSaturation;
  uniform float uWarmth;
  uniform float uShadows;
  uniform float uHighlights;
  out vec4 workspaceColor;

  const vec3 LUMA = vec3( 0.2126, 0.7152, 0.0722 );

  vec4 readSceneColor() {
    vec4 center = texelFetch( tDiffuse, ivec2( gl_FragCoord.xy ), 0 );
    if ( uEdgeStrength == 0.0 ) return center;

    // Only geometry edges qualify, leaving texture and emissive detail intact.
    float depth = texture( uOpaqueDepth, vUv ).r;
    float z = uClip.x * uClip.y / ( uClip.y - depth * ( uClip.y - uClip.x ) );
    vec2 gradient = abs( vec2( dFdx( z ), dFdy( z ) ) );
    float depthEdge = smoothstep( 0.015, 0.06, max( gradient.x, gradient.y ) / max( z, 0.15 ) );
    if ( depthEdge <= 0.0 ) return center;

    vec2 offset = ( gradient.x > gradient.y ? vec2( uTexelSize.x, 0.0 ) : vec2( 0.0, uTexelSize.y ) ) * 0.75;
    // The HDR target has no mipmaps. Explicit LOD keeps varying branches derivative-free.
    vec3 adjacent = 0.5 * ( textureLod( tDiffuse, vUv + offset, 0.0 ).rgb +
                            textureLod( tDiffuse, vUv - offset, 0.0 ).rgb );
    float centerLuma = dot( center.rgb, LUMA );
    float adjacentLuma = dot( adjacent, LUMA );
    float contrast = abs( centerLuma - adjacentLuma ) / max( centerLuma + adjacentLuma, 0.05 );
    float weight = uEdgeStrength * depthEdge * smoothstep( 0.06, 0.26, contrast );
    return vec4( mix( center.rgb, adjacent, weight ), center.a );
  }

  vec3 gradeColor( vec3 color ) {
    float y = dot( color, LUMA );
    float remaining = 1.0 - y;
    float midtone = y * remaining;
    // Anchor black and white, with independent shadow density and highlight roll-off.
    float gradedY = clamp( y + midtone * ( uContrast * ( y - 0.20 ) +
      uShadows * remaining * remaining + uHighlights * y ), 0.0, 1.0 );

    // Normalize the warm/cool adjustment to leave luminance under the tone curve's control.
    const vec3 warm = vec3( 0.85, -0.1422, -1.1 );
    float blueProtection = 1.0 - smoothstep( 0.02, 0.16, color.b - max( color.r, color.g ) );
    vec3 chroma = color - vec3( y ) + warm * uWarmth * midtone * blueProtection;
    chroma -= vec3( dot( chroma, LUMA ) );
    float peak = max( color.r, max( color.g, color.b ) );
    float saturation = mix( uSaturation, 1.0, smoothstep( 0.48, 0.98, peak ) );

    // Compress chroma as a vector near the gamut limits to preserve hue and highlight detail.
    float top = max( chroma.r, max( chroma.g, chroma.b ) );
    float bottom = min( chroma.r, min( chroma.g, chroma.b ) );
    float room = min( ( 1.0 - gradedY ) / max( top, 0.00001 ), gradedY / max( -bottom, 0.00001 ) );
    float scale = min( room, saturation * gradedY / max( y, 0.00001 ) );
    return vec3( gradedY ) + chroma * scale;
  }
`;

/** Extend Three.js's output pass so the grade shares its single AgX and display transfer. */
export class WorkspaceOutputPass extends OutputPass {
  constructor(depth: THREE.DepthTexture | null) {
    super();
    const uniforms = {
      uOpaqueDepth: { value: depth },
      uTexelSize: { value: new THREE.Vector2() },
      uClip: { value: new THREE.Vector2() },
      uEdgeStrength: { value: 0 },
      uGradeEnabled: { value: false },
      uContrast: { value: 0 },
      uSaturation: { value: 1 },
      uWarmth: { value: 0 },
      uShadows: { value: 0 },
      uHighlights: { value: 0 },
    };
    Object.assign(this.uniforms, uniforms);
    // Three.js 0.187 OutputShader uses GLSL 1 syntax. Upgrade its interface for explicit-LOD reads.
    this.material.glslVersion = THREE.GLSL3;
    this.material.vertexShader = this.material.vertexShader
      .replace(/\battribute\b/g, 'in')
      .replace(/\bvarying\b/g, 'out');
    this.material.fragmentShader = this.material.fragmentShader
      .replace(/\bvarying\b/g, 'in')
      .replace(/\bgl_FragColor\b/g, 'workspaceColor')
      .replace('void main() {', `${visualShader}\nvoid main() {`)
      .replace('texture2D( tDiffuse, vUv )', 'readSceneColor()')
      .replace('// color space', 'if ( uGradeEnabled ) workspaceColor.rgb = gradeColor( workspaceColor.rgb );\n// color space');
  }

  public override setSize(width: number, height: number): void {
    this.uniforms.uTexelSize.value.set(1 / Math.max(width, 1), 1 / Math.max(height, 1));
  }

  public update(camera: THREE.PerspectiveCamera, config: VisualConfig, displayGrade: boolean, edgeStrength: number): void {
    const u = this.uniforms;
    u.uClip.value.set(camera.near, camera.far);
    u.uGradeEnabled.value = displayGrade;
    u.uEdgeStrength.value = edgeStrength;
    u.uContrast.value = config.contrast;
    u.uSaturation.value = config.saturation;
    u.uWarmth.value = config.warmth;
    u.uShadows.value = config.shadows;
    u.uHighlights.value = config.highlights;
  }
}
