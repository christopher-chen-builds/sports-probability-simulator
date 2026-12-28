import { build } from 'esbuild'
import { mkdir, rm, copyFile } from 'node:fs/promises'
await rm('dist', { recursive: true, force: true })
await mkdir('dist')
await build({
  entryPoints: ['src/main.ts', 'src/worker.ts'],
  bundle: true,
  minify: true,
  format: 'esm',
  outdir: 'dist',
  target: ['es2022'],
})
for (const name of ['index.html', 'styles.css', 'mark.svg'])
  await copyFile('src/' + name, 'dist/' + name)
for (const [family, file] of [
  ['@fontsource-variable/manrope', 'manrope-latin-wght-normal'],
  ['@fontsource/barlow-condensed', 'barlow-condensed-latin-600-normal'],
]) {
  const folder = 'node_modules/' + family
  await copyFile(folder + '/files/' + file + '.woff2', 'dist/' + file + '.woff2')
  await copyFile(folder + '/LICENSE', 'dist/' + file.split('-')[0] + '-license.txt')
}
