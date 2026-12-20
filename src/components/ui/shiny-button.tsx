import {
  useEffect, useRef, type AnchorHTMLAttributes, type ButtonHTMLAttributes,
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
  showSpeckle = true, showSheen = true, speckleOpacity = .15, ...props
}: ShinyButtonProps) {
  const text = useRef<HTMLSpanElement>(null);
  const blocked = disabled || loading;
  useEffect(() => {
    const node = text.current?.parentElement;
    if (!node || blocked || !window.CSS?.registerProperty || !window.IntersectionObserver) return;
    let visible = false;
    const update = () => node.toggleAttribute('data-gleam', visible && !document.hidden);
    const observer = new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; update(); });
    observer.observe(node);
    document.addEventListener('visibilitychange', update);
    return () => {
      observer.disconnect();
      document.removeEventListener('visibilitychange', update);
      node.removeAttribute('data-gleam');
    };
  }, [blocked, props.href]);

  const shared = {
    className: `ui-action shiny-button ${className}`.trim(),
    'data-size': size,
    'aria-disabled': blocked || undefined,
    'aria-busy': loading || undefined,
    style: {
      '--shine-fill': fillColor,
      '--shine-text': labelColor,
      '--shine-accent': accentColor,
      '--shine-soft': accentSoftColor,
      '--shine-duration': sweepDuration === undefined ? undefined : `${sweepDuration}s`,
      '--shine-ease': easeDuration === undefined ? undefined : `${easeDuration}s`,
      '--shine-arc': `${arcWidth}%`,
      '--shine-dots': showSpeckle ? speckleOpacity : 0,
      '--shine-sheen': showSheen ? .16 : 0,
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
