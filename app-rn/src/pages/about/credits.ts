// Shared: contributors and supporters, copied from the two lists in web/local/credits.json.
// Not named credits.json: the car's bundler would load it in place of this file.
import data from './creditsData.json';

export interface Credit {
  name: string;
  github?: string;
  tier?: string;
  count?: number;
}

const json = data as { contributors?: Credit[]; supporters?: Credit[] };

export const CONTRIBUTORS: Credit[] = json.contributors ?? [];
export const SUPPORTERS: Credit[] = json.supporters ?? [];
