import type { UploadImage } from './media-upload';

type PendingFile = { id: string; file: File };
export type UploadRow = {
  id: string;
  name: string;
  state: 'waiting' | 'uploading' | 'failed' | 'done';
  progress: number;
  error?: string;
};

export class ImageQueue {
  private active = 0;
  private files = new Map<string, File>();
  private rows = new Map<string, UploadRow>();

  constructor(
    private upload: UploadImage,
    private insert: (id: string, url: string) => void,
    private notify: (rows: UploadRow[]) => void,
  ) {}

  add(items: PendingFile[]) {
    for (const { id, file } of items) {
      this.files.set(id, file);
      this.rows.set(id, { id, name: file.name, state: 'waiting', progress: 0 });
    }
    this.pump();
  }

  retry(id: string) {
    const row = this.rows.get(id);
    if (row?.state !== 'failed') return;
    row.state = 'waiting';
    row.progress = 0;
    row.error = undefined;
    this.pump();
  }

  cancel(id: string) {
    this.files.delete(id);
    this.rows.delete(id);
    this.publish();
  }

  clear() {
    this.files.clear();
    this.rows.clear();
  }

  private publish() {
    this.notify(Array.from(this.rows.values(), row => ({ ...row })));
  }

  private pump() {
    for (const row of this.rows.values()) {
      if (this.active >= 3) break;
      if (row.state !== 'waiting') continue;
      this.active++;
      row.state = 'uploading';
      void this.process(row);
    }
    this.publish();
  }

  private async process(row: UploadRow) {
    const current = () => this.rows.get(row.id) === row;
    try {
      const url = await this.upload(this.files.get(row.id)!, progress => {
        if (!current()) return;
        row.progress = progress;
        this.publish();
      });
      if (!current()) return;
      this.insert(row.id, url);
      row.state = 'done';
      row.progress = 100;
      this.files.delete(row.id);
    } catch (error) {
      row.state = 'failed';
      row.error = error instanceof Error ? error.message : '업로드에 실패했습니다.';
    } finally {
      this.active--;
      if (this.rows.size) this.pump();
    }
  }
}
