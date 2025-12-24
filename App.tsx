import React from 'react';
import GameCanvas from './components/GameCanvas';

const App: React.FC = () => {
  return (
    <div className="min-h-screen bg-slate-900 flex flex-col items-center justify-center p-4">
      <div className="mb-6 text-center">
        <h1 className="text-2xl md:text-3xl font-bold text-white mb-2 tracking-tight">
          Calendar Breaker
        </h1>
        <p className="text-slate-400 text-sm md:text-base">
          Clear your schedule before it overwhelms you.
        </p>
      </div>
      
      <GameCanvas />
      
      <div className="mt-8 text-center text-slate-500 text-xs">
        <p>Tip: Click or tap to launch the cursor (ball).</p>
        <p>Short meetings (high levels) are harder to hit!</p>
      </div>
    </div>
  );
};

export default App;