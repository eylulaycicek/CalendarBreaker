import React, { useRef, useEffect, useState, useCallback } from 'react';
import { Ball, Paddle, Meeting, GameState, Particle } from '../types';
import { 
  CANVAS_WIDTH, CANVAS_HEIGHT, 
  PADDLE_WIDTH, PADDLE_HEIGHT, PADDLE_COLOR, 
  BALL_RADIUS, BALL_SPEED_BASE, BALL_COLOR, 
  TOTAL_LIVES 
} from '../constants';
import { generateLevel } from '../services/levelGenerator';
import { initializeGoogleApi, loginAndFetchEvents } from '../services/googleCalendar';
import Overlay from './Overlay';

const GameCanvas: React.FC = () => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const requestRef = useRef<number>(0);
  
  // Game State Refs (for high-performance loop)
  const gameStateRef = useRef<GameState>(GameState.MENU);
  const ballRef = useRef<Ball>({ x: CANVAS_WIDTH / 2, y: CANVAS_HEIGHT - 40, dx: 0, dy: 0, radius: BALL_RADIUS, speed: BALL_SPEED_BASE, active: false });
  const paddleRef = useRef<Paddle>({ x: (CANVAS_WIDTH - PADDLE_WIDTH) / 2, y: CANVAS_HEIGHT - PADDLE_HEIGHT - 10, width: PADDLE_WIDTH, height: PADDLE_HEIGHT, color: PADDLE_COLOR });
  const meetingsRef = useRef<Meeting[]>([]);
  const particlesRef = useRef<Particle[]>([]);
  const scoreRef = useRef<number>(0);
  const livesRef = useRef<number>(TOTAL_LIVES);
  const levelRef = useRef<number>(1);
  
  // Calendar Integration Refs
  const realTitlesRef = useRef<string[]>([]);

  // React State for UI updates (lower frequency)
  const [uiState, setUiState] = useState({
    score: 0,
    lives: TOTAL_LIVES,
    level: 1,
    gameState: GameState.MENU,
    customEventsCount: 0
  });

  // --- Particle System ---
  const createParticles = (x: number, y: number, color: string) => {
    for (let i = 0; i < 8; i++) {
      particlesRef.current.push({
        x, y,
        dx: (Math.random() - 0.5) * 6,
        dy: (Math.random() - 0.5) * 6,
        life: 1.0,
        color: color,
        size: Math.random() * 3 + 2
      });
    }
  };

  const updateParticles = () => {
    for (let i = particlesRef.current.length - 1; i >= 0; i--) {
      const p = particlesRef.current[i];
      p.x += p.dx;
      p.y += p.dy;
      p.life -= 0.03; // Fade out
      if (p.life <= 0) {
        particlesRef.current.splice(i, 1);
      }
    }
  };

  const drawParticles = (ctx: CanvasRenderingContext2D) => {
    particlesRef.current.forEach(p => {
      ctx.globalAlpha = p.life;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
    });
    ctx.globalAlpha = 1.0;
  };

  // --- Physics & Logic ---

  const resetBall = () => {
    ballRef.current = {
      x: paddleRef.current.x + PADDLE_WIDTH / 2,
      y: paddleRef.current.y - BALL_RADIUS - 2,
      dx: 0,
      dy: 0,
      radius: BALL_RADIUS,
      speed: BALL_SPEED_BASE + (levelRef.current * 0.5), // Faster ball on higher levels
      active: false
    };
  };

  const launchBall = () => {
    if (!ballRef.current.active && gameStateRef.current === GameState.PLAYING) {
      ballRef.current.active = true;
      ballRef.current.dy = -ballRef.current.speed;
      ballRef.current.dx = (Math.random() * 2 - 1) * ballRef.current.speed;
    }
  };

  const checkCollisions = () => {
    const ball = ballRef.current;
    const paddle = paddleRef.current;

    // Walls
    if (ball.x + ball.radius > CANVAS_WIDTH || ball.x - ball.radius < 0) {
      ball.dx *= -1;
      // Keep in bounds
      ball.x = Math.max(ball.radius, Math.min(CANVAS_WIDTH - ball.radius, ball.x));
    }
    if (ball.y - ball.radius < 0) {
      ball.dy *= -1;
    }

    // Paddle
    if (
      ball.y + ball.radius >= paddle.y &&
      ball.y - ball.radius <= paddle.y + paddle.height &&
      ball.x >= paddle.x &&
      ball.x <= paddle.x + paddle.width
    ) {
      // Calculate hit position relative to paddle center (-1 to 1)
      let hitPoint = (ball.x - (paddle.x + paddle.width / 2)) / (paddle.width / 2);
      
      // Add some "english" / spin angle
      let angle = hitPoint * (Math.PI / 3); // Max 60 degrees

      ball.dx = ball.speed * Math.sin(angle);
      ball.dy = -ball.speed * Math.cos(angle);
      
      // Prevent sticking
      ball.y = paddle.y - ball.radius - 1;
    }

    // Floor (Death)
    if (ball.y - ball.radius > CANVAS_HEIGHT) {
      livesRef.current -= 1;
      setUiState(prev => ({ ...prev, lives: livesRef.current }));
      
      if (livesRef.current <= 0) {
        setGameState(GameState.GAME_OVER);
      } else {
        resetBall();
      }
    }

    // Meetings (Bricks)
    const meetings = meetingsRef.current;
    let hitMeeting = false;

    for (let i = 0; i < meetings.length; i++) {
      const m = meetings[i];
      if (!m.active) continue;

      // Simple AABB collision for ball vs rect
      // Find closest point on rectangle to circle center
      const closestX = Math.max(m.x, Math.min(ball.x, m.x + m.width));
      const closestY = Math.max(m.y, Math.min(ball.y, m.y + m.height));

      const distanceX = ball.x - closestX;
      const distanceY = ball.y - closestY;
      const distanceSquared = (distanceX * distanceX) + (distanceY * distanceY);

      if (distanceSquared < (ball.radius * ball.radius)) {
        // Collision detected
        m.active = false;
        hitMeeting = true;
        scoreRef.current += 100 * levelRef.current;
        setUiState(prev => ({ ...prev, score: scoreRef.current }));
        createParticles(closestX, closestY, m.color);

        // Determine reflection side
        // If we were more horizontal than vertical relative to the corner...
        // A simple heuristic: checks overlap amounts
        const overlapX = (ball.radius + m.width/2) - Math.abs(ball.x - (m.x + m.width/2));
        const overlapY = (ball.radius + m.height/2) - Math.abs(ball.y - (m.y + m.height/2));

        if (overlapX < overlapY) {
          ball.dx *= -1;
        } else {
          ball.dy *= -1;
        }
        
        break; // Only hit one brick per frame to prevent weird tunneling
      }
    }

    // Check Level Complete
    if (hitMeeting) {
      const remaining = meetings.filter(m => m.active).length;
      if (remaining === 0) {
        setGameState(GameState.LEVEL_COMPLETE);
      }
    }
  };

  const update = () => {
    if (gameStateRef.current !== GameState.PLAYING) return;

    const ball = ballRef.current;

    // Move Ball
    if (ball.active) {
      ball.x += ball.dx;
      ball.y += ball.dy;
      checkCollisions();
    } else {
      // Stick to paddle
      ball.x = paddleRef.current.x + PADDLE_WIDTH / 2;
    }

    updateParticles();
  };

  const draw = (ctx: CanvasRenderingContext2D) => {
    // Clear
    ctx.clearRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);

    // Draw Background Grid (Calendar style)
    ctx.strokeStyle = '#e5e7eb';
    ctx.lineWidth = 1;
    // Horizontal hour lines
    for (let i = 0; i < CANVAS_HEIGHT; i += 60) {
      ctx.beginPath();
      ctx.moveTo(0, i);
      ctx.lineTo(CANVAS_WIDTH, i);
      ctx.stroke();
    }
    // Vertical day lines (based on columns roughly)
    // Just drawing simple vertical lines for aesthetic
    for (let i = 0; i < CANVAS_WIDTH; i += CANVAS_WIDTH / 4) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i, CANVAS_HEIGHT);
      ctx.stroke();
    }


    // Draw Meetings
    meetingsRef.current.forEach(m => {
      if (!m.active) return;
      
      // Shadow
      ctx.fillStyle = 'rgba(0,0,0,0.1)';
      ctx.beginPath();
      ctx.roundRect(m.x + 2, m.y + 2, m.width, m.height, 4);
      ctx.fill();

      // Body
      ctx.fillStyle = m.color;
      ctx.beginPath();
      ctx.roundRect(m.x, m.y, m.width, m.height, 4);
      ctx.fill();
      
      // Border line on left
      ctx.fillStyle = 'rgba(0,0,0,0.1)';
      ctx.fillRect(m.x, m.y, 4, m.height);

      // Text
      if (m.height > 20) {
        ctx.fillStyle = 'white';
        ctx.font = 'bold 12px Inter, sans-serif';
        ctx.fillText(m.title, m.x + 8, m.y + 16);
        
        if (m.height > 40 && m.time) {
           ctx.font = '10px Inter, sans-serif';
           ctx.fillStyle = 'rgba(255,255,255,0.8)';
           ctx.fillText(m.time, m.x + 8, m.y + 30);
        }
      }
    });

    // Draw Paddle
    const p = paddleRef.current;
    ctx.fillStyle = p.color;
    ctx.shadowBlur = 10;
    ctx.shadowColor = 'rgba(0,0,0,0.2)';
    ctx.beginPath();
    ctx.roundRect(p.x, p.y, p.width, p.height, 8);
    ctx.fill();
    ctx.shadowBlur = 0;

    // Draw Ball
    const b = ballRef.current;
    ctx.beginPath();
    ctx.arc(b.x, b.y, b.radius, 0, Math.PI * 2);
    ctx.fillStyle = BALL_COLOR;
    ctx.fill();
    // Ball Highlight
    ctx.beginPath();
    ctx.arc(b.x - 2, b.y - 2, 2, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255,255,255,0.5)';
    ctx.fill();

    // Draw Particles
    drawParticles(ctx);
  };

  const gameLoop = useCallback(() => {
    const canvas = canvasRef.current;
    if (canvas) {
      const ctx = canvas.getContext('2d');
      if (ctx) {
        update();
        draw(ctx);
      }
    }
    requestRef.current = requestAnimationFrame(gameLoop);
  }, []);

  // --- Input Handling ---

  const handleMouseMove = (e: React.MouseEvent<HTMLCanvasElement> | React.TouchEvent<HTMLCanvasElement>) => {
    if (gameStateRef.current !== GameState.PLAYING && gameStateRef.current !== GameState.MENU && gameStateRef.current !== GameState.LEVEL_COMPLETE) return;
    
    const canvas = canvasRef.current;
    if (!canvas) return;

    const rect = canvas.getBoundingClientRect();
    let clientX = 0;

    if ('touches' in e) {
      clientX = e.touches[0].clientX;
    } else {
      clientX = (e as React.MouseEvent).clientX;
    }

    // Map screen X to canvas X considering scaling
    const scaleX = CANVAS_WIDTH / rect.width;
    const canvasX = (clientX - rect.left) * scaleX;

    // Center paddle on mouse
    paddleRef.current.x = Math.max(0, Math.min(CANVAS_WIDTH - PADDLE_WIDTH, canvasX - PADDLE_WIDTH / 2));
  };

  // --- Game Control ---

  const setGameState = (newState: GameState) => {
    gameStateRef.current = newState;
    setUiState(prev => ({ ...prev, gameState: newState }));
  };

  const startGame = () => {
    meetingsRef.current = generateLevel(levelRef.current, realTitlesRef.current);
    resetBall();
    setGameState(GameState.PLAYING);
  };

  const restartGame = () => {
    levelRef.current = 1;
    scoreRef.current = 0;
    livesRef.current = TOTAL_LIVES;
    setUiState(prev => ({
      ...prev,
      score: 0,
      lives: TOTAL_LIVES,
      level: 1,
      gameState: GameState.MENU
    }));
    startGame();
  };

  const nextLevel = () => {
    levelRef.current += 1;
    setUiState(prev => ({ ...prev, level: levelRef.current }));
    startGame();
  };

  // --- Calendar Integration ---

  const handleConnectCalendar = async (clientId: string) => {
    // 1. Init API
    await new Promise<void>((resolve) => {
       initializeGoogleApi(clientId, () => resolve());
    });

    // 2. Login & Fetch
    const titles = await loginAndFetchEvents();
    
    if (titles.length > 0) {
      realTitlesRef.current = titles;
      setUiState(prev => ({ ...prev, customEventsCount: titles.length }));
    }
  };

  // --- Lifecycle ---

  useEffect(() => {
    // Initial Setup
    meetingsRef.current = generateLevel(1, realTitlesRef.current);
    requestRef.current = requestAnimationFrame(gameLoop);
    return () => cancelAnimationFrame(requestRef.current!);
  }, [gameLoop]);

  return (
    <div className="relative w-full max-w-[800px] aspect-[4/3] bg-white rounded-xl shadow-2xl overflow-hidden ring-8 ring-gray-800">
      {/* HUD */}
      <div className="absolute top-0 left-0 w-full h-12 bg-white/90 backdrop-blur-sm border-b border-gray-200 flex items-center justify-between px-6 z-10 text-sm font-semibold text-gray-700">
        <div className="flex gap-4">
          <span className="bg-gray-100 px-3 py-1 rounded-md">Day {uiState.level}</span>
          <span className="bg-blue-50 text-blue-600 px-3 py-1 rounded-md">Score: {uiState.score}</span>
        </div>
        <div className="flex gap-1">
          {Array.from({ length: Math.max(0, uiState.lives) }).map((_, i) => (
            <div key={i} className="w-3 h-3 rounded-full bg-red-500 shadow-sm" />
          ))}
        </div>
      </div>

      <canvas
        ref={canvasRef}
        width={CANVAS_WIDTH}
        height={CANVAS_HEIGHT}
        className="w-full h-full cursor-none block touch-none"
        onMouseMove={handleMouseMove}
        onTouchMove={handleMouseMove}
        onClick={launchBall}
      />
      
      <Overlay 
        gameState={uiState.gameState} 
        score={uiState.score} 
        level={uiState.level}
        customEventsCount={uiState.customEventsCount}
        onStart={startGame}
        onRestart={restartGame}
        onNextLevel={nextLevel}
        onConnectCalendar={handleConnectCalendar}
      />
    </div>
  );
};

export default GameCanvas;