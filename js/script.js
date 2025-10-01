
const selector = '.js-canvas';
const canvasContainer = document.querySelector(selector);

// Pixiアプリケーション作成
const app = new PIXI.Application({
  resizeTo: canvasContainer,
  backgroundAlpha: 0
});
canvasContainer.appendChild(app.view);

// ステージ構成
const stage = app.stage;
const slidesContainer = new PIXI.Container();
stage.addChild(slidesContainer);

// displacement フィルターの準備
let displacementSprite = PIXI.Sprite.from('./images/texture.png');
displacementSprite.texture.baseTexture.wrapMode = PIXI.WRAP_MODES.REPEAT;
displacementSprite.scale.set(2); // ノイズ模様を大きめに
const displacementFilter = new PIXI.filters.DisplacementFilter(displacementSprite);
stage.addChild(displacementSprite);
stage.filters = [displacementFilter];

// 画像スプライト
const defaultImagePath = './images/forest.jpg';
let image = PIXI.Sprite.from(defaultImagePath);
image.anchor.set(0.5);
image.alpha = 0;
slidesContainer.addChild(image);

// ファイルアップロード処理
const fileInput = document.getElementById('image-upload');
fileInput.addEventListener('change', handleImageUpload);

// メイン画像アップロード処理
function handleImageUpload(event) {
  const file = event.target.files[0];
  if (!file) return;
  
  const reader = new FileReader();
  reader.onload = function(e) {
    // 古いスプライトを削除
    slidesContainer.removeChild(image);
    
    // 新しい画像でスプライトを作成
    image = PIXI.Sprite.from(e.target.result);
    image.anchor.set(0.5);
    image.alpha = 0;
    slidesContainer.addChild(image);
    
    // キャンバスにフィット
    if (image.texture.baseTexture.valid) {
      fitImageToCanvas();
    } else {
      image.texture.baseTexture.on('loaded', fitImageToCanvas);
    }
    
    // アニメーション再生
    runTimeline();
  };
  reader.readAsDataURL(file);
}

// GUI経由で画像アップロードを開始
function triggerImageUpload() {
  fileInput.click();
}

// 画像読み込み後にフィットさせる
function fitImageToCanvas() {
  const w = app.renderer.width;
  const h = app.renderer.height;

  image.x = w / 2;
  image.y = h / 2;

  const texW = image.texture.width;
  const texH = image.texture.height;

  if (texW === 0 || texH === 0) return;

  const scale = Math.max(w / texW, h / texH);
  image.scale.set(scale);
}

if (image.texture.baseTexture.valid) {
  fitImageToCanvas();
} else {
  image.texture.baseTexture.on('loaded', fitImageToCanvas);
}
window.addEventListener('resize', fitImageToCanvas);

// ノイズを動かす
app.ticker.add(() => {
  displacementSprite.x += params.noiseSpeedX;
  displacementSprite.y += params.noiseSpeedY;
});

// dat.GUI パラメータ定義
const params = {
  displacementStartX: 80,
  displacementStartY: 30,
  displacementEndX: 0,
  displacementEndY: 0,
  alpha: 1,
  duration: 3.0,
  noiseSpeedX: 3.2,
  noiseSpeedY: 0.1,
  spriteScaleX: 2.5,
  spriteScaleY: 1.5,
  uploadImage: () => triggerImageUpload(),
  playTimeline: () => runTimeline()
};

// dat.GUI UI追加
const gui = new dat.GUI();

// 画像フォルダ
const imageFolder = gui.addFolder('画像設定');
const uploadController = imageFolder.add(params, 'uploadImage').name('画像をアップロードする');
// コントローラーのDOM要素を取得してクラスを追加（後でCSSでスタイリングするため）
setTimeout(() => {
  if (uploadController.__li) {
    uploadController.__li.classList.add('upload-image');
  }
}, 100);
imageFolder.open();

// エフェクトフォルダ
const effectsFolder = gui.addFolder('エフェクト設定');
effectsFolder.add(params, 'displacementStartX', 0, 300).name('歪み X軸');
effectsFolder.add(params, 'displacementStartY', 0, 300).name('歪み Y軸');
// effectsFolder.add(params, 'displacementEndX', 0, 300).name('End Displace X');
// effectsFolder.add(params, 'displacementEndY', 0, 300).name('End Displace Y');
effectsFolder.add(params, 'spriteScaleX', 0.1, 5).step(0.1).name('ノイズサイズ X軸').onChange(val => {
  displacementSprite.scale.x = val;
});
effectsFolder.add(params, 'spriteScaleY', 0.1, 5).step(0.1).name('ノイズサイズ Y軸').onChange(val => {
  displacementSprite.scale.y = val;
});
effectsFolder.add(params, 'alpha', 0, 1).step(0.01).name('最終透明度');
effectsFolder.add(params, 'duration', 0.1, 6).step(0.1).name('アニメーション時間');
effectsFolder.add(params, 'noiseSpeedX', 0, 8).step(0.01).name('ゆらぎ速度 X軸');
effectsFolder.add(params, 'noiseSpeedY', 0, 8).step(0.01).name('ゆらぎ速度 Y軸');
effectsFolder.open();

// dat.GUIにカスタムクラスを追加する関数
function customizeDatGui() {
  // GUIのルート要素を取得
  const guiContainer = document.querySelector('.dg.ac');
  if (guiContainer) {
    guiContainer.classList.add('custom-dat-gui');
    
    // 全ての関数コントローラー（ボタン）にクラスを追加
    const functionControllers = document.querySelectorAll('.dg .function .property-name');
    functionControllers.forEach(element => {
      element.classList.add('gui-button');
    });
  }
}

// GUIが完全に生成された後にカスタマイズを適用
setTimeout(customizeDatGui, 100);

// メインコントロール
const playButton = gui.add(params, 'playTimeline').name('▶ 再生する ※Enterキーでも再生可');
// 再生ボタンには特別なクラスを追加（後でスタイリングするため）
setTimeout(() => {
  if (playButton.__li) {
    playButton.__li.classList.add('play-button-container');
  }
}, 100);

// アニメーションのタイムライン
let currentTimeline = null;

// Timeline 再実行関数（GUIの値を使う）
function runTimeline() {
  // 進行中のアニメーションがあれば強制的に停止
  if (currentTimeline) {
    currentTimeline.kill();
  }
  
  // まず透明状態に戻す（即時反映）
  image.alpha = 0;
  
  // 歪み効果もリセット
  displacementFilter.scale.x = params.displacementStartX;
  displacementFilter.scale.y = params.displacementStartY;

  // 遅延してからアニメーションスタート（0.3秒後）
  currentTimeline = gsap.timeline({ delay: 0.3 })
    .to(displacementFilter.scale, {
      x: params.displacementStartX,
      y: params.displacementStartY,
      duration: 0
    })
    .to(image, {
      alpha: params.alpha,
      duration: params.duration * 0.7 // アニメーション全体の70%の時間でフェードイン
    }, 0)
    .to(displacementFilter.scale, {
      x: params.displacementEndX,
      y: params.displacementEndY,
      duration: params.duration,
      ease: 'circ.out'
    }, 0);
}

// GUI表示・非表示の制御関数
function toggleGuiVisibility(visible) {
  // GUIのDOMを取得
  const guiElement = document.querySelector('.dg.ac');
  
  if (guiElement) {
    if (visible === undefined) {
      // 引数がない場合は現在の状態を反転
      guiElement.style.display = (guiElement.style.display === 'none') ? '' : 'none';
    } else {
      // 引数がある場合はその値に設定
      guiElement.style.display = visible ? '' : 'none';
    }
  }
}

// 初回実行
setTimeout(() => {
  runTimeline();
}, 2000);

// キーボードイベント（EnterキーとSpaceキー）
document.addEventListener('keydown', function(event) {
  // Enterキー（キーコード13）が押されたとき
  if (event.key === 'Enter' || event.keyCode === 13) {
    runTimeline();
  }
  
  // スペースキー（キーコード32）が押されたとき
  if ((event.key === ' ' || event.keyCode === 32) && event.target === document.body) {
    event.preventDefault(); // デフォルトのスクロール動作を防止
    toggleGuiVisibility();
  }
});
