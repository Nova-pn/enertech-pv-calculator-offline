import { execFileSync } from 'node:child_process';
import { existsSync } from 'node:fs';

function run(command, args) {
  execFileSync(command, args, { stdio: 'inherit' });
}

if (!existsSync('dist/index.html')) run('npm', ['run', 'build']);
run('npx', ['cap', 'copy']);
