const path = require('node:path')
const tsxDir = path.dirname(require.resolve('tsx/package.json'))
const esbuild = require(require.resolve('esbuild', { paths: [tsxDir] }))

module.exports = {
	process(sourceText, sourcePath) {
		const { code, map } = esbuild.transformSync(sourceText, {
			loader: sourcePath.endsWith('.tsx') ? 'tsx' : 'ts',
			format: 'cjs',
			target: 'es2022',
			sourcemap: 'inline',
			sourcefile: sourcePath
		})
		return { code, map }
	}
}
