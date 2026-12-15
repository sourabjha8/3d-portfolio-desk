export class FrameCache {
  constructor(options: {
    directory: string;
    width: number;
    height: number;
    count: number;
    openEnd: number;
    budget: number;
    onFrame: (index: number) => void;
    onError: (index: number, failures: number) => void;
  });
  get(index: number): ImageBitmap | undefined;
  plan(index: number, direction: number, displayed: number): void;
  close(): void;
}
