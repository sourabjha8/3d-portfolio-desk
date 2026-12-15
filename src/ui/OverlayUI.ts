export class OverlayUI {
  private readonly loadingOverlay: HTMLElement;
  private readonly loadingBarFill: HTMLElement;
  private readonly loadingStage: HTMLElement;
  private readonly loadingPercent: HTMLElement;
  private readonly errorOverlay: HTMLElement;
  private readonly errorTitle: HTMLElement;
  private readonly errorMessage: HTMLElement;
  private readonly errorRetry: HTMLButtonElement;
  private readonly fallbackImage: HTMLImageElement;
  private readonly hero: HTMLElement;

  constructor() {
    this.loadingOverlay = this.requireElement('loading-overlay');
    this.loadingBarFill = this.requireElement('loading-bar-fill');
    this.loadingStage = this.requireElement('loading-stage');
    this.loadingPercent = this.requireElement('loading-percent');
    this.errorOverlay = this.requireElement('error-overlay');
    this.errorTitle = this.requireElement('error-title');
    this.errorMessage = this.requireElement('error-message');
    this.errorRetry = this.requireElement('error-retry') as HTMLButtonElement;
    this.fallbackImage = this.requireElement('workspace-fallback') as HTMLImageElement;
    this.hero = this.requireElement('top');

    this.errorRetry.addEventListener('click', () => {
      window.location.reload();
    });
  }

  private requireElement(id: string): HTMLElement {
    const el = document.getElementById(id);
    if (!el) {
      throw new Error(`Required UI element "#${id}" not found.`);
    }
    return el;
  }

  public updateProgress(progress: number, stage: string): void {
    const pct = Math.max(0, Math.min(100, Math.round(progress * 100)));
    this.loadingBarFill.style.width = `${pct}%`;
    this.loadingPercent.textContent = `${pct}%`;
    this.loadingStage.textContent = stage;
  }

  public hideLoading(): void {
    this.loadingOverlay.classList.add('fade-out');
    this.hero.dataset.intro = 'ready';
  }

  public showError(title: string, message: string): void {
    this.hero.dataset.intro = 'complete';
    this.loadingOverlay.classList.add('hidden');
    this.requireElement('workspace-canvas').classList.add('hidden');
    this.fallbackImage.src = `${import.meta.env.BASE_URL}environment/workspace-fallback.webp`;
    this.fallbackImage.classList.remove('hidden');
    this.errorTitle.textContent = title;
    this.errorMessage.textContent = message;
    this.errorOverlay.classList.remove('hidden');
  }
}
