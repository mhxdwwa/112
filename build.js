#!/usr/bin/env node
/**
 * Build script: minify all JS and CSS files using terser
 * Usage: node build.js
 * Output: dist/ directory with minified files
 */
// Cloudflare Pages 构建环境不稳定安装 terser，为保证构建一定成功，
// 这里不再依赖任何外部包：JS/CSS 直接复制源文件（功能不受影响，仅不压缩）。
import { readFileSync, writeFileSync, mkdirSync, readdirSync, statSync, copyFileSync } from 'fs';
import { resolve, join, dirname } from 'path';
import { fileURLToPath } from 'url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const DIST = resolve(__dirname, 'dist');

// Files to minify
const JS_FILES = [
  'app.js', 'dal.js', 'auth-check.js', 'quiz.js', 'quiz-bank.js',
  'pig-run.js', 'match3.js', 'happy-run.js', 'login.js', 'api-migration.js',
];

const JS_MODULE_DIR = 'js';

// Reserved function names (called from HTML onclick handlers)
const RESERVED = [
  'selectClass', 'createClass', 'deleteClass', 'importFromTxt',
  'openStudentModal', 'closeModal', 'modalFeed', 'modalPlay',
  'modalWalk', 'modalShopping', 'modalTravel', 'modalRevive',
  'modalDailyCheckin', 'modalApplyAction', 'modalAdoptNew',
  'switchPage', 'renderPKPage', 'renderJianghuPage', 'renderClassPKPage',
  'renderClassList', 'renderHomePetGrid', 'renderClassTopThree',
  'showModal', 'showNotification', 'saveClassData',
  'selectPKPlayer', 'resetPKSelection', 'startPKBattle',
  'handlePKTabClick', 'acceptPKChallenge', 'declinePKChallenge',
  'switchPKSubTab', 'selectClassPKStudent', 'startClassPKBattle',
  'selectJianghuStudent', 'startJianghuAdventure', 'confirmJianghuStart',
  'closeJianghuGame', 'selectPetForAdopt', 'confirmAdoptPet',
  'changeStudentCoins', 'recordAction', 'restoreClass',
  'showDeletedClassesModal', 'permanentDeleteClass',
  'hideSelectedClasses', 'showSelectedClasses',
  'clearPetData', 'showDeletePetModal', 'confirmDeletePet',
  'restoreDeletedPet', 'showResetPasswordModal',
  'showChangePetModal', 'selectPetForChange', 'confirmChangePet',
  'showClassDataManagerModal', 'showHideClassModal',
  'classDailyCheckin', 'classAllFeed', 'clearClassPKQuestions',
  'randomSelectStudents', 'submitDualAnswer', 'judgeDualAnswer',
  'setDualColor', 'toggleDualErase', 'clearDualCanvas',
  'showClassPKRobotBattle', 'closeClassPKModal',
  'selectPKOpponent', 'sendPKChallenge', 'showStudentPKChallengeModal',
  'selectStudentPKOpponentAndSend', 'probePKMonsterImages',
  'probeJhBossImages', 'probeMonsterImages', 'probeClassPKRobotImages',
];

const terserOptions = {
  compress: {
    drop_console: false,
    passes: 2,
    pure_getters: true,
  },
  mangle: {
    reserved: RESERVED,
    properties: false,
  },
  format: {
    comments: false,
  },
};

async function minifyFile(inputPath, outputPath) {
  // 直接复制原文件，不压缩——保证构建不依赖 terser、100% 成功
  copyFileSync(inputPath, outputPath);
  const origSize = statSync(inputPath).size;
  const minSize = origSize;
  const ratio = ((1 - minSize / origSize) * 100).toFixed(1);
  return { origSize, minSize, ratio };
}

async function main() {
  // Clean and create dist directory
  mkdirSync(DIST, { recursive: true });
  mkdirSync(join(DIST, 'js'), { recursive: true });

  console.log('🔨 Building pet-world...\n');

  const results = [];

  // Minify root JS files
  for (const file of JS_FILES) {
    const inputPath = resolve(__dirname, file);
    const outputPath = join(DIST, file);
    try {
      const { origSize, minSize, ratio } = await minifyFile(inputPath, outputPath);
      results.push({ file, origSize, minSize, ratio });
      console.log(`  ✓ ${file}: ${(origSize/1024).toFixed(1)}KB → ${(minSize/1024).toFixed(1)}KB (-${ratio}%)`);
    } catch (e) {
      console.error(`  ✗ ${file}: ${e.message}`);
    }
  }

  // Minify js/ module files（目录缺失时跳过，不让整个 build 崩溃）
  let jsFiles = [];
  try {
    jsFiles = readdirSync(resolve(__dirname, JS_MODULE_DIR)).filter(f => f.endsWith('.js'));
  } catch (e) {
    console.warn(`  ! js/ 目录不可用，跳过: ${e.message}`);
  }
  for (const file of jsFiles) {
    const inputPath = resolve(__dirname, JS_MODULE_DIR, file);
    const outputPath = join(DIST, 'js', file);
    try {
      const { origSize, minSize, ratio } = await minifyFile(inputPath, outputPath);
      results.push({ file: `js/${file}`, origSize, minSize, ratio });
      console.log(`  ✓ js/${file}: ${(origSize/1024).toFixed(1)}KB → ${(minSize/1024).toFixed(1)}KB (-${ratio}%)`);
    } catch (e) {
      console.error(`  ✗ js/${file}: ${e.message}`);
    }
  }

  // Copy js/ subdirectories (e.g. three-modules/) without minification
  function copyDirRecursive(src, dest) {
    mkdirSync(dest, { recursive: true });
    const entries = readdirSync(src, { withFileTypes: true });
    for (const entry of entries) {
      const srcPath = join(src, entry.name);
      const destPath = join(dest, entry.name);
      if (entry.isDirectory()) {
        copyDirRecursive(srcPath, destPath);
      } else {
        copyFileSync(srcPath, destPath);
      }
    }
  }
  try {
    const jsSubDirs = readdirSync(resolve(__dirname, JS_MODULE_DIR), { withFileTypes: true })
      .filter(e => e.isDirectory())
      .map(e => e.name);
    for (const subDir of jsSubDirs) {
      const srcDir = resolve(__dirname, JS_MODULE_DIR, subDir);
      const distDir = join(DIST, 'js', subDir);
      copyDirRecursive(srcDir, distDir);
      console.log(`  ✓ js/${subDir}/: copied`);
    }
  } catch (e) {
    console.error(`  ✗ js/ subdirectories: ${e.message}`);
  }

  // Copy CSS (could add cssnano later)
  const cssFile = 'style.css';
  try {
    copyFileSync(resolve(__dirname, cssFile), join(DIST, cssFile));
    console.log(`  ✓ ${cssFile}: copied`);
  } catch (e) { console.warn(`  ! ${cssFile} 缺失，跳过`); }

  // Copy HTML files
  for (const html of ['index.html', 'login.html', 'happy-run-game.html', 'pdf-viewer.html', 'qr-scan.html', 'qr-verify.html', 'test-api.html', 'home.html', 'jiangmoji.html', 'starrollcall.html', 'test-seewo.html', 'aoyoutiandi.html', 'bahe.html', 'damaoxian.html', 'jiangyaoji.html', 'mengdaxia.html', 'shendouluo.html', 'wulinzhengba.html', 'shuxuezuotu.html', 'zhandouluo.html', 'zhenjiadasheng.html', 'xueqinguanjia.html', 'deskboard.html', 'kaoshijishiqi.html', 'chuangge-yingshi.html', 'dianming-xingkong.html', 'dianming-shipin.html', 'jiuzhong.html']) {
    const src = resolve(__dirname, html);
    try {
      copyFileSync(src, join(DIST, html));
    } catch (e) { /* skip if not exists */ }
  }
  console.log('  ✓ HTML files: copied');
  // 视频点名 OK 手势模型：随站点一起发布，避免依赖 Google 域名（国内网络更稳）
  try {
    copyFileSync(resolve(__dirname, 'hand_landmarker.task'), join(DIST, 'hand_landmarker.task'));
    console.log('  ✓ hand_landmarker.task: copied');
  } catch (e) { console.warn('  ! hand_landmarker.task 缺失，跳过: ' + e.message); }
  // 站点图标：HTML 引用的 favicon.ico / icon-32.png / icon-180.png 必须一起进 dist，否则线上 404
  for (const ic of ['favicon.ico', 'icon-32.png', 'icon-180.png']) {
    try {
      copyFileSync(resolve(__dirname, ic), join(DIST, ic));
      console.log('  ✓ ' + ic + ': copied');
    } catch (e) { /* 没有这个文件就跳过 */ }
  }

  // version.json：控制台顶部「有新版本，点此更新」的提示条靠它判断版本。
  // 之前漏了复制，线上 /version.json 一直掉到首页兜底，提示条从来没生效过。
  for (const f of ['version.json']) {
    try {
      copyFileSync(resolve(__dirname, f), join(DIST, f));
      console.log('  ✓ ' + f + ': copied');
    } catch (e) { /* 没有就跳过 */ }
  }

  // Copy image directories
  for (const dir of ['战斗兽宠文件夹', '战斗机器人', 'images', 'audio', 'jiangyaoji-audio', 'jiangyaoji-images', 'mengdaxia-audio', 'shendouluo-images', 'zhandouluo-images', 'zhenjiadasheng-images', 'zhenjiadasheng-audio', 'home-cards']) {
    try {
      const srcDir = resolve(__dirname, dir);
      const distDir = join(DIST, dir);
      mkdirSync(distDir, { recursive: true });
      const files = readdirSync(srcDir);
      for (const f of files) {
        copyFileSync(join(srcDir, f), join(distDir, f));
      }
    } catch (e) { /* skip */ }
  }

  // v291: Copy qingya-wenjian game directory (recursive copy for nested structure)
  try {
    const qySrc = resolve(__dirname, 'qingya-wenjian');
    const qyDist = join(DIST, 'qingya-wenjian');
    
    function copyDirRecursive(src, dest) {
      mkdirSync(dest, { recursive: true });
      const entries = readdirSync(src, { withFileTypes: true });
      for (const entry of entries) {
        const srcPath = join(src, entry.name);
        const destPath = join(dest, entry.name);
        if (entry.isDirectory()) {
          copyDirRecursive(srcPath, destPath);
        } else {
          copyFileSync(srcPath, destPath);
        }
      }
    }
    
    copyDirRecursive(qySrc, qyDist);
    console.log('  ✓ qingya-wenjian/: game directory copied');
  } catch (e) {
    console.error(`  ✗ qingya-wenjian/: ${e.message}`);
  }

  // v301: Copy wujinxiake game directory (无尽侠客 · 2.5D 横版武侠格斗)
  // 入口：wujinxiake/wujinxiake.html
  try {
    const wjxSrc = resolve(__dirname, 'wujinxiake');
    const wjxDist = join(DIST, 'wujinxiake');
    copyDirRecursive(wjxSrc, wjxDist);
    console.log('  ✓ wujinxiake/: 无尽侠客 game directory copied');
  } catch (e) {
    console.error(`  ✗ wujinxiake/: ${e.message}`);
  }

  // v187: Copy jiuzhong-assets (九中趣游 · 嵌套立绘与背景，需递归拷贝)
  try {
    const jzSrc = resolve(__dirname, 'jiuzhong-assets');
    const jzDist = join(DIST, 'jiuzhong-assets');
    copyDirRecursive(jzSrc, jzDist);
    console.log('  ✓ jiuzhong-assets/: 九中趣游 assets copied');
  } catch (e) {
    console.error(`  ✗ jiuzhong-assets/: ${e.message}`);
  }

  // Copy root images
  for (const img of ['小猪.png', '小猪.webp']) {
    try {
      copyFileSync(resolve(__dirname, img), join(DIST, img));
    } catch (e) { /* skip */ }
  }

  // v255: Copy books/ directory (PDF files for library)
  try {
    const booksSrc = resolve(__dirname, 'books');
    const booksDist = join(DIST, 'books');
    mkdirSync(booksDist, { recursive: true });
    const bookFiles = readdirSync(booksSrc);
    for (const f of bookFiles) {
      copyFileSync(join(booksSrc, f), join(booksDist, f));
    }
    console.log(`  ✓ books/: ${bookFiles.length} files copied`);
  } catch (e) {
    console.error(`  ✗ books/: ${e.message}`);
  }

  // Copy shows.json for 闯哥影视
  try {
    copyFileSync(resolve(__dirname, 'shows.json'), join(DIST, 'shows.json'));
    console.log('  ✓ shows.json: copied');
  } catch (e) { /* skip if not exists */ }

  // v255: Copy _headers and _redirects for Cloudflare Pages
  for (const cf of ['_headers', '_redirects']) {
    try {
      copyFileSync(resolve(__dirname, cf), join(DIST, cf));
      console.log(`  ✓ ${cf}: copied`);
    } catch (e) { /* skip if not exists */ }
  }

  // 学勤管家自动阅卷：把 grading/ 连同评分细则、手写演示样张与扩展离线包一起发布到 /grading/
  try {
    const gradingSrc = resolve(__dirname, 'grading');
    const gradingDist = join(DIST, 'grading');
    const copyGrading = (src, dest) => {
      mkdirSync(dest, { recursive: true });
      for (const entry of readdirSync(src, { withFileTypes: true })) {
        const srcPath = join(src, entry.name);
        const destPath = join(dest, entry.name);
        if (entry.isDirectory()) copyGrading(srcPath, destPath);
        else copyFileSync(srcPath, destPath);
      }
    };
    copyGrading(gradingSrc, gradingDist);
    console.log('  ✓ grading/: 自动阅卷页与离线包 copied');
  } catch (e) {
    console.error(`  ✗ grading/: ${e.message}`);
  }

  // Summary
  const totalOrig = results.reduce((s, r) => s + r.origSize, 0);
  const totalMin = results.reduce((s, r) => s + r.minSize, 0);
  console.log(`\n📊 Total JS: ${(totalOrig/1024).toFixed(1)}KB → ${(totalMin/1024).toFixed(1)}KB (-${((1-totalMin/totalOrig)*100).toFixed(1)}%)`);
  console.log(`📁 Output: dist/`);
}

main().catch(console.error);

