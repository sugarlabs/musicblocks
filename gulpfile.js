/*
  global

  require, exports
*/

// Initialize modules
// Importing specific gulp API functions lets us write them below as series() instead of gulp.series()
const { src, dest, watch, parallel } = require("gulp");
// Importing all the Gulp-related packages we want to use
const sourcemaps = require("gulp-sourcemaps");
const sass = require("gulp-sass")(require("sass"));
const concat = require("gulp-concat");
const uglify = require("gulp-uglify");
const babel = require("gulp-babel");
const postcss = require("gulp-postcss");
const autoprefixer = require("autoprefixer");
const cssnano = require("cssnano");
const replace = require("gulp-replace");
const minifyCSS = require("gulp-clean-css");

// File paths
const files = {
    jsPath: ["js/**/*.js", "!js/**/__tests__/**", "!js/**/*.test.js"],
    cssPath: "css/*.css",
    sassPath: "css/*.sass",
    vendorPath: [
        "node_modules/jquery/dist/jquery.min.js",
        "node_modules/jquery-ui-dist/jquery-ui.min.js",
        "node_modules/materialize-css/dist/js/materialize.min.js",
        "node_modules/howler/howler.min.js",
        "node_modules/tone/build/Tone.js"
    ]
};

const sassTask = () => {
    return src(files.sassPath)
        .pipe(sourcemaps.init()) // initialize sourcemaps first
        .pipe(sass()) // compile SASS to CSS
        .pipe(postcss([autoprefixer(), cssnano()])) // PostCSS plugins
        .pipe(sourcemaps.write(".")) // write sourcemaps file in current directory
        .pipe(dest("dist/css")); // put final CSS in dist folder
};

const cssTask = () => {
    return src(files.cssPath)
        .pipe(minifyCSS({ compatibility: "ie8" }))
        .pipe(dest("dist/css"));
};

// JS task: concatenates and uglifies JS files to app.min.js
const jsTask = () => {
    return src(files.jsPath)
        .pipe(concat("app.min.js"))
        .pipe(
            babel({
                presets: ["@babel/env"]
            })
        )
        .pipe(uglify())
        .pipe(dest("dist"));
};

// Vendor task: concatenates vendor libraries into vendor.min.js
const vendorTask = () => {
    return src(files.vendorPath)
        .pipe(concat("vendor.min.js", { newLine: "\n" }))
        .pipe(dest("dist"));
};

// Cachebust
const cbString = new Date().getTime();
const cacheBustTask = () => {
    return src(["index.html"])
        .pipe(replace(/cb=\d+/g, "cb=" + cbString))
        .pipe(dest("."));
};

// Watch task: watch SASS, CSS and JS files for changes
const watchTask = () => {
    return watch(
        [...files.jsPath, files.cssPath, files.sassPath],
        parallel(jsTask, cssTask, sassTask)
    );
};

// Non-blocking production build: currently rebuilds dist/vendor.min.js from
// npm dependencies (index.html loads dist/css/* directly from committed files
// and loads js/ via RequireJS rather than dist/app.min.js).
const build = vendorTask;

exports.vendorTask = vendorTask;
exports.cacheBustTask = cacheBustTask;
exports.watch = watchTask;
exports.build = build;
exports.default = build;
