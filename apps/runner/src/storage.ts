import { createClient, type SupabaseClient } from '@supabase/supabase-js';

/** Public artifact layout shared with the web app. */
export const paths = {
  question: (q: string) => `questions/${q}.json`,
  forecast: (f: string) => `forecasts/${f}/forecast.json`,
  seed: (f: string) => `forecasts/${f}/seed.md`,
  run: (f: string, i: number, file: 'actions.jsonl' | 'report.md' | 'citations.json' | 'manifest.json' | 'interviews.json') =>
    `forecasts/${f}/run-${i}/${file}`,
};

export class ArtifactStore {
  private readonly client: SupabaseClient;

  constructor(
    url: string,
    serviceKey: string,
    private readonly bucket: string,
  ) {
    this.client = createClient(url, serviceKey, { auth: { persistSession: false } });
  }

  async put(path: string, content: string, contentType = 'application/json'): Promise<void> {
    const { error } = await this.client.storage
      .from(this.bucket)
      .upload(path, new Blob([content], { type: contentType }), { upsert: true, contentType });
    if (error) throw new Error(`upload ${path}: ${error.message}`);
  }

  publicUrl(path: string): string {
    return this.client.storage.from(this.bucket).getPublicUrl(path).data.publicUrl;
  }
}
