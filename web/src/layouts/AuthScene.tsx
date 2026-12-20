import { useState } from 'react';
import { Pause, Play } from 'lucide-react';
import { useTranslation } from 'react-i18next';

// Keep this component mounted across authentication routes to preserve the pause state.
export default function AuthScene() {
  const [paused, setPaused] = useState(false);
  const { t } = useTranslation();
  return (
    <>
      <div className="lake-scene" data-paused={paused} aria-hidden="true">
        <div />
        <span />
      </div>
      <button
        className="lake-pause"
        type="button"
        aria-label={t(paused ? 'lake.play' : 'lake.pause')}
        onClick={() => setPaused(!paused)}
      >
        {paused ? <Play size={18} /> : <Pause size={18} />}
      </button>
    </>
  );
}
