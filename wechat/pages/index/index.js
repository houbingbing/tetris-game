// 俄罗斯方块 - 微信小程序版
// 核心逻辑与网页版共享，适配小程序 API

// 游戏常量
const COLS = 10;
const ROWS = 20;
const BLOCK_SIZE = 30;
const COLORS = [
  null,
  '#00f0f0', // I - 青色
  '#0000f0', // J - 蓝色
  '#f0a000', // L - 橙色
  '#f0f000', // O - 黄色
  '#00f000', // S - 绿色
  '#a000f0', // T - 紫色
  '#f00000'  // Z - 红色
];

// 方块形状定义
const SHAPES = [
  null,
  [[0,0,0,0], [1,1,1,1], [0,0,0,0], [0,0,0,0]], // I
  [[2,0,0], [2,2,2], [0,0,0]],                   // J
  [[0,0,3], [3,3,3], [0,0,0]],                   // L
  [[4,4], [4,4]],                                 // O
  [[0,5,5], [5,5,0], [0,0,0]],                   // S
  [[0,6,0], [6,6,6], [0,0,0]],                   // T
  [[7,7,0], [0,7,7], [0,0,0]]                    // Z
];

Page({
  data: {
    score: 0,
    level: 1,
    lines: 0,
    isPlaying: false,
    paused: false
  },

  onLoad() {
    this.initGame();
  },

  onUnload() {
    if (this.gameLoopId) {
      clearTimeout(this.gameLoopId);
    }
  },

  // 初始化游戏
  initGame() {
    // 获取 canvas 上下文
    const query = wx.createSelectorQuery();
    query.select('#gameCanvas')
      .fields({ node: true, size: true })
      .exec((res) => {
        if (res[0]) {
          const canvas = res[0].node;
          const ctx = canvas.getContext('2d');
          this.canvas = canvas;
          this.ctx = ctx;
          
          // 设置 canvas 尺寸
          const dpr = wx.getSystemInfoSync().pixelRatio;
          canvas.width = 300 * dpr;
          canvas.height = 600 * dpr;
          ctx.scale(dpr, dpr);
          
          this.init();
          this.draw();
        }
      });

    query.select('#nextCanvas')
      .fields({ node: true, size: true })
      .exec((res) => {
        if (res[0]) {
          const canvas = res[0].node;
          const ctx = canvas.getContext('2d');
          this.nextCanvas = canvas;
          this.nextCtx = ctx;
          
          const dpr = wx.getSystemInfoSync().pixelRatio;
          canvas.width = 100 * dpr;
          canvas.height = 100 * dpr;
          ctx.scale(dpr, dpr);
        }
      });
  },

  // 游戏初始化
  init() {
    this.board = Array.from({ length: ROWS }, () => Array(COLS).fill(0));
    this.resetStats();
  },

  resetStats() {
    this.setData({
      score: 0,
      level: 1,
      lines: 0
    });
    this.score = 0;
    this.level = 1;
    this.lines = 0;
    this.dropInterval = 1000;
    this.gameOver = false;
    this.paused = false;
    this.isPlaying = false;
    this.currentPiece = null;
    this.nextPiece = null;
    this.lastDrop = Date.now();
  },

  // 生成方块
  generatePiece() {
    const type = Math.floor(Math.random() * 7) + 1;
    const shape = SHAPES[type].map(row => [...row]);
    return {
      type,
      shape,
      x: Math.floor((COLS - shape[0].length) / 2),
      y: 0
    };
  },

  // 开始游戏
  startGame() {
    if (this.data.isPlaying) return;

    this.init();
    this.isPlaying = true;
    this.paused = false;
    this.nextPiece = this.generatePiece();
    this.spawnPiece();
    this.lastDrop = Date.now();
    
    this.setData({
      isPlaying: true,
      paused: false
    });

    this.gameLoop();
  },

  // 生成当前方块
  spawnPiece() {
    this.currentPiece = this.nextPiece;
    this.nextPiece = this.generatePiece();
    this.currentPiece.x = Math.floor((COLS - this.currentPiece.shape[0].length) / 2);
    this.currentPiece.y = 0;

    if (this.checkCollision(this.currentPiece.x, this.currentPiece.y, this.currentPiece.shape)) {
      this.gameOver = true;
      this.isPlaying = false;
      
      this.setData({
        isPlaying: false
      });
      
      wx.showModal({
        title: '游戏结束',
        content: `得分：${this.score}`,
        showCancel: false
      });
    }

    this.drawNextPiece();
  },

  // 检查碰撞
  checkCollision(x, y, shape) {
    for (let row = 0; row < shape.length; row++) {
      for (let col = 0; col < shape[row].length; col++) {
        if (shape[row][col]) {
          const newX = x + col;
          const newY = y + row;

          if (newX < 0 || newX >= COLS || newY >= ROWS) {
            return true;
          }

          if (newY >= 0 && this.board[newY][newX]) {
            return true;
          }
        }
      }
    }
    return false;
  },

  // 旋转
  rotate() {
    if (!this.currentPiece || this.data.paused) return;

    const shape = this.currentPiece.shape;
    const N = shape.length;
    const rotated = Array.from({ length: N }, () => Array(N).fill(0));

    for (let row = 0; row < N; row++) {
      for (let col = 0; col < N; col++) {
        rotated[col][N - 1 - row] = shape[row][col];
      }
    }

    if (!this.checkCollision(this.currentPiece.x, this.currentPiece.y, rotated)) {
      this.currentPiece.shape = rotated;
    } else if (!this.checkCollision(this.currentPiece.x - 1, this.currentPiece.y, rotated)) {
      this.currentPiece.x -= 1;
      this.currentPiece.shape = rotated;
    } else if (!this.checkCollision(this.currentPiece.x + 1, this.currentPiece.y, rotated)) {
      this.currentPiece.x += 1;
      this.currentPiece.shape = rotated;
    }

    this.draw();
  },

  // 左移
  moveLeft() {
    if (!this.currentPiece || this.data.paused) return;
    const newX = this.currentPiece.x - 1;
    if (!this.checkCollision(newX, this.currentPiece.y, this.currentPiece.shape)) {
      this.currentPiece.x = newX;
      this.draw();
    }
  },

  // 右移
  moveRight() {
    if (!this.currentPiece || this.data.paused) return;
    const newX = this.currentPiece.x + 1;
    if (!this.checkCollision(newX, this.currentPiece.y, this.currentPiece.shape)) {
      this.currentPiece.x = newX;
      this.draw();
    }
  },

  // 下落
  drop() {
    if (!this.currentPiece || this.data.paused) return;
    const newY = this.currentPiece.y + 1;
    if (!this.checkCollision(this.currentPiece.x, newY, this.currentPiece.shape)) {
      this.currentPiece.y = newY;
      this.draw();
    } else {
      this.lockPiece();
    }
  },

  // 硬降落
  hardDrop() {
    if (!this.currentPiece || this.data.paused) return;
    while (!this.checkCollision(this.currentPiece.x, this.currentPiece.y + 1, this.currentPiece.shape)) {
      this.currentPiece.y++;
      this.score += 2;
    }
    this.lockPiece();
    this.updateUI();
  },

  // 锁定方块
  lockPiece() {
    const { x, y, shape, type } = this.currentPiece;

    for (let row = 0; row < shape.length; row++) {
      for (let col = 0; col < shape[row].length; col++) {
        if (shape[row][col] && y + row >= 0) {
          this.board[y + row][x + col] = type;
        }
      }
    }

    this.clearLines();
    this.spawnPiece();
    this.draw();
  },

  // 消除行
  clearLines() {
    let linesCleared = 0;

    for (let row = ROWS - 1; row >= 0; row--) {
      if (this.board[row].every(cell => cell !== 0)) {
        this.board.splice(row, 1);
        this.board.unshift(Array(COLS).fill(0));
        linesCleared++;
        row++;
      }
    }

    if (linesCleared > 0) {
      this.lines += linesCleared;
      this.score += [0, 100, 300, 500, 800][linesCleared] * this.level;

      const newLevel = Math.floor(this.lines / 10) + 1;
      if (newLevel > this.level) {
        this.level = newLevel;
        this.dropInterval = Math.max(100, 1000 - (this.level - 1) * 100);
      }

      this.updateUI();
    }
  },

  // 暂停/继续
  togglePause() {
    if (!this.data.isPlaying || this.gameOver) return;

    const paused = !this.data.paused;
    this.paused = paused;
    
    this.setData({
      paused
    });

    if (!paused) {
      this.lastDrop = Date.now();
      this.gameLoop();
    }
  },

  // 重置游戏
  resetGame() {
    if (this.gameLoopId) {
      clearTimeout(this.gameLoopId);
    }
    this.init();
    this.draw();
    
    this.setData({
      isPlaying: false,
      paused: false
    });
  },

  // 更新 UI
  updateUI() {
    this.setData({
      score: this.score,
      level: this.level,
      lines: this.lines
    });
  },

  // 绘制
  draw() {
    if (!this.ctx) return;

    const ctx = this.ctx;
    
    // 清空画布
    ctx.fillStyle = '#0a0a1a';
    ctx.fillRect(0, 0, 300, 600);

    // 绘制网格
    ctx.strokeStyle = 'rgba(0, 212, 255, 0.1)';
    for (let x = 0; x <= COLS; x++) {
      ctx.beginPath();
      ctx.moveTo(x * BLOCK_SIZE, 0);
      ctx.lineTo(x * BLOCK_SIZE, ROWS * BLOCK_SIZE);
      ctx.stroke();
    }
    for (let y = 0; y <= ROWS; y++) {
      ctx.beginPath();
      ctx.moveTo(0, y * BLOCK_SIZE);
      ctx.lineTo(COLS * BLOCK_SIZE, y * BLOCK_SIZE);
      ctx.stroke();
    }

    // 绘制已锁定的方块
    for (let row = 0; row < ROWS; row++) {
      for (let col = 0; col < COLS; col++) {
        if (this.board[row][col]) {
          this.drawBlock(col, row, COLORS[this.board[row][col]]);
        }
      }
    }

    // 绘制当前方块
    if (this.currentPiece) {
      const { x, y, shape, type } = this.currentPiece;
      for (let row = 0; row < shape.length; row++) {
        for (let col = 0; col < shape[row].length; col++) {
          if (shape[row][col]) {
            this.drawBlock(x + col, y + row, COLORS[type]);
          }
        }
      }
    }
  },

  // 绘制单个方块
  drawBlock(x, y, color) {
    const padding = 1;
    this.ctx.fillStyle = color;
    this.ctx.fillRect(
      x * BLOCK_SIZE + padding,
      y * BLOCK_SIZE + padding,
      BLOCK_SIZE - padding * 2,
      BLOCK_SIZE - padding * 2
    );

    // 高光效果
    this.ctx.fillStyle = 'rgba(255, 255, 255, 0.3)';
    this.ctx.fillRect(
      x * BLOCK_SIZE + padding,
      y * BLOCK_SIZE + padding,
      BLOCK_SIZE - padding * 2,
      4
    );
  },

  // 绘制下一个方块
  drawNextPiece() {
    if (!this.nextCtx || !this.nextPiece) return;

    const ctx = this.nextCtx;
    ctx.fillStyle = '#0a0a1a';
    ctx.fillRect(0, 0, 100, 100);

    const { shape, type } = this.nextPiece;
    const blockSize = 20;
    const offsetX = (100 - shape[0].length * blockSize) / 2;
    const offsetY = (100 - shape.length * blockSize) / 2;

    for (let row = 0; row < shape.length; row++) {
      for (let col = 0; col < shape[row].length; col++) {
        if (shape[row][col]) {
          ctx.fillStyle = COLORS[type];
          ctx.fillRect(
            offsetX + col * blockSize + 1,
            offsetY + row * blockSize + 1,
            blockSize - 2,
            blockSize - 2
          );
        }
      }
    }
  },

  // 游戏主循环
  gameLoop() {
    if (!this.isPlaying || this.paused || this.gameOver) return;

    const now = Date.now();
    const deltaTime = now - this.lastDrop;

    if (deltaTime >= this.dropInterval) {
      this.drop();
      this.lastDrop = now;
    }

    this.gameLoopId = setTimeout(() => this.gameLoop(), 16);
  }
});
