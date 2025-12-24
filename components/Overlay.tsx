import React, { useState, useEffect } from 'react';
import { GameState } from '../types';
import { Play, RotateCcw, Calendar, CheckCircle, Link2, AlertCircle } from 'lucide-react';

interface OverlayProps {
  gameState: GameState;
  score: number;
  level: number;
  customEventsCount: number;
  onStart: () => void;
  onRestart: () => void;
  onNextLevel: () => void;
  onConnectCalendar: (clientId: string) => Promise<void>;
}

const Overlay: React.FC<OverlayProps> = ({ 
  gameState, score, level, customEventsCount, 
  onStart, onRestart, onNextLevel, onConnectCalendar 
}) => {
  const [clientId, setClientId] = useState('');
  const [showSettings, setShowSettings] = useState(false);
  const [connecting, setConnecting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const savedId = localStorage.getItem('google_client_id');
    if (savedId) setClientId(savedId);
  }, []);

  const handleConnect = async () => {
    if (!clientId) {
      setError("Client ID required");
      return;
    }
    setError(null);
    setConnecting(true);
    localStorage.setItem('google_client_id', clientId);
    
    try {
      await onConnectCalendar(clientId);
      setShowSettings(false);
    } catch (e) {
      setError("Connection failed. Check Client ID / Console.");
      console.error(e);
    } finally {
      setConnecting(false);
    }
  };

  if (gameState === GameState.PLAYING) return null;

  return (
    <div className="absolute inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50">
      <div className="bg-white p-8 rounded-2xl shadow-2xl max-w-md w-full text-center border-4 border-blue-500 overflow-y-auto max-h-[90vh]">
        
        {gameState === GameState.MENU && !showSettings && (
          <div className="space-y-6">
            <div className="flex justify-center mb-4">
              <div className="w-20 h-20 bg-blue-100 rounded-full flex items-center justify-center relative">
                <Calendar className="w-10 h-10 text-blue-600" />
                {customEventsCount > 0 && (
                   <div className="absolute -top-1 -right-1 bg-green-500 text-white text-xs font-bold w-6 h-6 rounded-full flex items-center justify-center border-2 border-white">
                     ✓
                   </div>
                )}
              </div>
            </div>
            <h1 className="text-4xl font-extrabold text-gray-800 tracking-tight">Calendar Breaker</h1>
            <p className="text-gray-500">
              {customEventsCount > 0 
                ? `Ready to smash ${customEventsCount} real meetings!` 
                : "Clear your schedule. Literally."}
            </p>
            
            <div className="space-y-3">
              <button 
                onClick={onStart}
                className="w-full py-3 bg-blue-600 hover:bg-blue-700 text-white rounded-xl font-bold text-lg transition-all transform hover:scale-105 flex items-center justify-center gap-2 shadow-lg"
              >
                <Play className="w-5 h-5" /> Start Work Day
              </button>

              <button 
                onClick={() => setShowSettings(true)}
                className="w-full py-2 bg-white hover:bg-gray-50 text-gray-700 border-2 border-gray-200 rounded-xl font-semibold text-sm transition-all flex items-center justify-center gap-2"
              >
                <Link2 className="w-4 h-4" /> 
                {customEventsCount > 0 ? 'Sync Calendar Again' : 'Connect Google Calendar'}
              </button>
            </div>
          </div>
        )}

        {gameState === GameState.MENU && showSettings && (
           <div className="space-y-4 text-left">
             <div className="flex justify-between items-center mb-2">
               <h3 className="font-bold text-gray-800 text-lg">Calendar Setup</h3>
               <button onClick={() => setShowSettings(false)} className="text-gray-400 hover:text-gray-600">✕</button>
             </div>
             
             <div className="text-xs text-gray-500 bg-blue-50 p-3 rounded-lg space-y-2">
               <p>To play with your real calendar, you need a <strong>Google Client ID</strong>.</p>
               <ol className="list-decimal pl-4 space-y-1">
                 <li>Go to Google Cloud Console</li>
                 <li>Create a project & enable Calendar API</li>
                 <li>Create OAuth Client ID (Web Application)</li>
                 <li>Add <code>{window.location.origin}</code> to Authorized Origins</li>
                 <li>Paste Client ID below</li>
               </ol>
             </div>

             <div>
               <label className="block text-xs font-bold text-gray-700 mb-1">Client ID</label>
               <input 
                 type="text" 
                 value={clientId}
                 onChange={(e) => setClientId(e.target.value)}
                 placeholder="1234...apps.googleusercontent.com"
                 className="w-full p-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 outline-none"
               />
             </div>
             
             {error && (
               <div className="flex items-center gap-2 text-red-500 text-xs bg-red-50 p-2 rounded">
                 <AlertCircle className="w-4 h-4" /> {error}
               </div>
             )}

             <button 
                onClick={handleConnect}
                disabled={connecting}
                className="w-full py-2 bg-gray-800 hover:bg-gray-900 text-white rounded-lg font-bold text-sm transition-all flex items-center justify-center gap-2"
              >
                {connecting ? 'Connecting...' : 'Fetch My Meetings'}
              </button>
           </div>
        )}

        {gameState === GameState.GAME_OVER && (
          <div className="space-y-6">
             <div className="flex justify-center mb-4">
              <div className="w-20 h-20 bg-red-100 rounded-full flex items-center justify-center animate-bounce">
                <span className="text-4xl">📅</span>
              </div>
            </div>
            <h2 className="text-3xl font-bold text-gray-800">Meeting Overload!</h2>
            <p className="text-gray-600">You couldn't clear your calendar in time.</p>
            <div className="bg-gray-100 p-4 rounded-lg">
              <p className="text-sm uppercase tracking-wide text-gray-500">Final Score</p>
              <p className="text-3xl font-mono font-bold text-gray-900">{score}</p>
            </div>
            <button 
              onClick={onRestart}
              className="w-full py-3 bg-gray-800 hover:bg-gray-900 text-white rounded-xl font-bold text-lg transition-all flex items-center justify-center gap-2 shadow-lg"
            >
              <RotateCcw className="w-5 h-5" /> Restart Career
            </button>
          </div>
        )}

        {gameState === GameState.LEVEL_COMPLETE && (
          <div className="space-y-6">
            <div className="flex justify-center mb-4">
              <div className="w-20 h-20 bg-green-100 rounded-full flex items-center justify-center">
                <CheckCircle className="w-10 h-10 text-green-600" />
              </div>
            </div>
            <h2 className="text-3xl font-bold text-gray-800">Day {level} Complete!</h2>
            <p className="text-gray-600">Inbox zero achieved. Ready for tomorrow?</p>
            <p className="text-sm text-orange-500 font-medium">Warning: Meetings are getting shorter...</p>
            <button 
              onClick={onNextLevel}
              className="w-full py-3 bg-green-600 hover:bg-green-700 text-white rounded-xl font-bold text-lg transition-all transform hover:scale-105 flex items-center justify-center gap-2 shadow-lg"
            >
              <Play className="w-5 h-5" /> Start Day {level + 1}
            </button>
          </div>
        )}
      </div>
    </div>
  );
};

export default Overlay;