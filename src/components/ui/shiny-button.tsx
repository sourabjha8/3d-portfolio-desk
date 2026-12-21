"use client";

import {
  useEffect, useId, useRef, type AnchorHTMLAttributes, type ButtonHTMLAttributes,
  type CSSProperties, type ReactNode,
} from 'react';
import './shiny-button.css';

type Options = {
  label?: string;
  icon?: ReactNode;
  size?: 'standard' | 'compact';
  disabled?: boolean;
  loading?: boolean;
  loadingLabel?: string;
  fillColor?: string;
  labelColor?: string;
  accentColor?: string;
  accentSoftColor?: string;
  sweepDuration?: number;
  easeDuration?: number;
  arcWidth?: number;
  cornerRadius?: number;
  showSpeckle?: boolean;
  showSheen?: boolean;
  speckleOpacity?: number;
};
export type ShinyButtonProps = Options & (
  | ({ href: string } & Omit<AnchorHTMLAttributes<HTMLAnchorElement>, 'children'>)
  | ({ href?: never } & Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'children'>)
);

export function ShinyButton({
  label = 'Get in touch', icon, size = 'standard', disabled = false, loading = false,
  loadingLabel = 'Loading…', className = '', style, fillColor, labelColor, accentColor,
  accentSoftColor, sweepDuration, easeDuration, arcWidth = 5, cornerRadius,
  showSpeckle = true, showSheen = true, speckleOpacity = .36, ...props
}: ShinyButtonProps) {
  const instanceId = useId();
  const text = useRef<HTMLSpanElement>(null);
  const blocked = disabled || loading;
  useEffect(() => {
    const node = text.current?.parentElement;
    if (!node || blocked) return;
    const events = new AbortController();
    const options = { signal: events.signal };
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
    function track(event: PointerEvent) {
      if (event.pointerType === 'touch') return;
      const button = event.currentTarget as HTMLElement;
      const bounds = button.getBoundingClientRect();
      button.style.setProperty('--shine-x', (event.clientX - bounds.left) + 'px');
      button.style.setProperty('--shine-y', (event.clientY - bounds.top) + 'px');
      button.toggleAttribute('data-gleam', true);
    }
    const clear = () => node.removeAttribute('data-gleam');
    const sync = () => {
      node.removeEventListener('pointermove', track);
      if (!reduced.matches) node.addEventListener('pointermove', track, options);
    };
    sync();
    reduced.addEventListener('change', sync, options);
    node.addEventListener('pointerenter', track, options);
    node.addEventListener('pointerleave', clear, options);
    node.addEventListener('pointercancel', clear, options);
    window.addEventListener('blur', clear, options);
    return () => {
      events.abort();
      clear();
    };
  }, [blocked, props.href]);

  const shared = {
    className: `ui-action shiny-button ${className}`.trim(),
    'data-size': size,
    'data-gleam-id': instanceId,
    'aria-disabled': blocked || undefined,
    'aria-busy': loading || undefined,
    style: {
      '--shine-fill': fillColor,
      '--shine-text': labelColor,
      '--shine-accent': accentColor,
      '--shine-soft': accentSoftColor,
      '--shine-ease': (easeDuration ?? sweepDuration ?? .18) + 's',
      '--shine-arc': `${arcWidth}%`,
      '--shine-dots': showSpeckle ? speckleOpacity : 0,
      '--shine-sheen': showSheen ? .44 : 0,
      borderRadius: cornerRadius, ...style,
    } as CSSProperties,
  };
  const content = <>
    <span ref={text}>{loading ? loadingLabel : label}</span>
    {!loading && icon && <span aria-hidden="true" className="inline-flex shrink-0">{icon}</span>}
  </>;
  if (props.href !== undefined) {
    return <a {...props} {...shared} href={blocked ? undefined : props.href}
      role={blocked ? 'link' : props.role} tabIndex={blocked ? -1 : props.tabIndex}
      onClick={blocked ? event => { event.preventDefault(); event.stopPropagation(); } : props.onClick}>
      {content}
    </a>;
  }
  return <button type="button" {...props} {...shared} disabled={blocked}>{content}</button>;
}

export default ShinyButton;
