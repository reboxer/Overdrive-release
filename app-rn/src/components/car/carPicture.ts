// Shared: the chosen car in its paint, drawn once in 3D and kept as a picture.
import { create } from 'zustand';
import { ensureModel, getManifest, getSelected } from '@api/endpoints/models';
import { remember, remembered } from '@platform/storage';
import type { SceneSet, SceneState } from './carSceneTypes';

interface CarPicture {
  /** What the picture shows, or will show once it is drawn. */
  look: string;
  /** What to draw now. */
  set: SceneSet | null;
  picture: string | null;
}

const NOTHING: CarPicture = { look: '', set: null, picture: null };

function kept(key?: string): CarPicture {
  try {
    return { ...NOTHING, ...JSON.parse((key && remembered(key)) || '{}') };
  } catch {
    return NOTHING;
  }
}

/** With `keepAs` the picture is also there after a restart. */
function carPicture(keepAs?: string) {
  const store = create<CarPicture>(() => kept(keepAs));
  const get = store.getState;

  return {
    use: store,

    /** Asks which car it is now; only another car or paint is drawn again. */
    async read() {
      try {
        const [selected, list] = await Promise.all([
          getSelected(),
          getManifest(),
        ]);
        const id = selected.modelId || list.default || 'seal';
        const model = list.models.find(m => m.id === id);
        if (!model) return;
        const color = selected.color || '#E8E8EC';
        const look = `${id}|${color}`;
        if (look === get().look) return;
        store.setState({ ...NOTHING, look });
        const wanted = () => get().look === look;
        await ensureModel(model, () => undefined, wanted);
        const { file, displayScale, paintMeshHint } = model;
        if (wanted())
          store.setState({
            set: { model: { file, displayScale, paintMeshHint }, color },
          });
      } catch {
        // The next visit asks again.
        store.setState(s => (s.picture ? s : { look: '', set: null }));
      }
    },

    /** What the scene that draws it says. */
    hear(s: SceneState) {
      if (s.state === 'picture') {
        store.setState({ picture: s.url, set: null });
        if (keepAs)
          remember(
            keepAs,
            JSON.stringify({ look: get().look, picture: s.url }),
          );
      }
      // Drawn again on the next visit.
      if (s.state === 'error') store.setState({ look: '', set: null });
    },
  };
}

export const topCar = carPicture();
export const sideCar = carPicture('overdrive_side_car');
