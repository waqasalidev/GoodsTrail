import { spawn } from 'child_process';

const isWin = process.platform === 'win32';
const npmCmd = isWin ? 'npm.cmd' : 'npm';

const procs = [
  spawn(npmCmd, ['--prefix', 'backend', 'run', 'dev'], { stdio: 'inherit', shell: isWin }),
  spawn(npmCmd, ['--prefix', 'frontend', 'run', 'dev'], { stdio: 'inherit', shell: isWin }),
];

const shutdown = () => {
  for (const p of procs) {
    if (!p.killed) p.kill('SIGTERM');
  }
  process.exit(0);
};

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
