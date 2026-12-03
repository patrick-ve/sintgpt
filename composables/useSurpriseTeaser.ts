/**
 * "Write first, then pay" for the surprise ideas (server/utils/surpriseTeaser.ts).
 * After a poem, a visitor without Gezin or Hele familie gets one surprise idea; the
 * other two come after payment. The browser keeps the first idea and the
 * encrypted set in localStorage (at most 7 days), so they are still there
 * after the payment page. The server keeps nothing.
 */
export interface SurpriseIdea {
  title: string;
  materials: string;
  steps: string;
}

/** A hidden idea as the length of each part. */
export interface SurpriseIdeaShape {
  title: number;
  steps: number;
  materials: number;
}

export interface SurpriseTeaser {
  recipient: string;
  idea: SurpriseIdea;
  hidden: SurpriseIdeaShape[];
  /** All ideas, encrypted by the server. Gone once they are open. */
  locked?: string;
  /** All ideas, after payment. */
  ideas?: SurpriseIdea[];
  expiresAt: number;
}

type TeaserRequest = { name: string } & Record<string, unknown>;

const STORAGE_KEY = 'sintgpt-surprise-teaser';

const teaser = ref<SurpriseTeaser | null>(null);
const writing = ref(false);
const unlocking = ref(false);
let loaded = false;

function save(value: SurpriseTeaser | null) {
  try {
    if (value) localStorage.setItem(STORAGE_KEY, JSON.stringify(value));
    else localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Private mode or full storage: the ideas live for this page only.
  }
}

function load(): SurpriseTeaser | null {
  try {
    const value = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? 'null') as SurpriseTeaser | null;
    if (
      value && typeof value.recipient === 'string' && typeof value.idea?.title === 'string'
      && Array.isArray(value.hidden) && (typeof value.locked === 'string' || Array.isArray(value.ideas))
      && value.expiresAt > Date.now()
    ) {
      return value;
    }
  } catch {
    // Unreadable: drop it.
  }
  save(null);
  return null;
}

export const useSurpriseTeaser = () => {
  if (!loaded && import.meta.client) {
    loaded = true;
    teaser.value = load();
  }

  /** Asks the server for the ideas. Any refusal or error: no teaser, and the page stays as it was. */
  const write = async (request: TeaserRequest): Promise<boolean> => {
    if (writing.value) return false;
    writing.value = true;
    try {
      const result = await $fetch<Omit<SurpriseTeaser, 'recipient' | 'ideas'>>('/api/poem/surprise-teaser', {
        method: 'POST',
        body: request,
      });
      teaser.value = { ...result, recipient: request.name.trim() };
      save(teaser.value);
      return true;
    } catch {
      return false;
    } finally {
      writing.value = false;
    }
  };

  /**
   * With Gezin or Hele familie: all the ideas. They stay in the browser until they
   * expire or the page clears them. `expired` when the server cannot open
   * them any more; `error` leaves them for a later try.
   */
  const unlock = async (): Promise<SurpriseIdea[] | 'expired' | 'error'> => {
    const current = teaser.value;
    if (!current) return 'expired';
    if (current.ideas) return current.ideas;
    if (!current.locked || unlocking.value) return 'error';
    unlocking.value = true;
    try {
      const { ideas } = await $fetch<{ ideas: SurpriseIdea[] }>('/api/poem/surprise-unlock', {
        method: 'POST',
        body: { locked: current.locked },
      });
      const { locked: _locked, ...rest } = current;
      teaser.value = { ...rest, ideas };
      save(teaser.value);
      return ideas;
    } catch (error: any) {
      const reason = error?.data?.data?.reason;
      if (reason === 'expired' || reason === 'invalid') {
        clear();
        return 'expired';
      }
      return 'error';
    } finally {
      unlocking.value = false;
    }
  };

  const clear = () => {
    teaser.value = null;
    save(null);
  };

  return { teaser: readonly(teaser), writing: readonly(writing), unlocking: readonly(unlocking), write, unlock, clear };
};
