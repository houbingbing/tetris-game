// 俄罗斯方块游戏核心逻辑
// 可移植到微信小程序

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

// 游戏类
class TetrisGame {
    constructor(canvasId, nextCanvasId) {
        this.canvas = document.getElementById(canvasId);
        this.ctx = this.canvas.getContext('2d');
        this.nextCanvas = document.getElementById(nextCanvasId);
        this.nextCtx = this.nextCanvas.getContext('2d');
        
        this.board = [];
        this.score = 0;
        this.level = 1;
        this.lines = 0;
        this.gameOver = false;
        this.paused = false;
        this.isPlaying = false;
        
        this.currentPiece = null;
        this.nextPiece = null;
        this.dropInterval = 1000;
        this.lastDrop = 0;
        this.animationId = null;
        
        this.init();
    }
    
    init() {
        // 初始化游戏板
        this.board = Array.from({ length: ROWS }, () => Array(COLS).fill(0));
        this.resetStats();
        this.draw();
    }
    
    resetStats() {
        this.score = 0;
        this.level = 1;
        this.lines = 0;
        this.dropInterval = 1000;
        this.gameOver = false;
        this.paused = false;
        this.isPlaying = false;
        this.currentPiece = null;
        this.nextPiece = null;
        this.updateUI();
    }
    
    // 生成新方块
    generatePiece() {
        const type = Math.floor(Math.random() * 7) + 1;
        const shape = SHAPES[type].map(row => [...row]);
        return {
            type,
            shape,
            x: Math.floor((COLS - shape[0].length) / 2),
            y: 0
        };
    }
    
    // 开始游戏
    start() {
        if (this.isPlaying) return;
        
        this.init();
        this.isPlaying = true;
        this.paused = false;
        this.nextPiece = this.generatePiece();
        this.spawnPiece();
        this.lastDrop = performance.now();
        this.gameLoop();
        
        document.getElementById('startBtn').disabled = true;
        document.getElementById('pauseBtn').disabled = false;
    }
    
    // 生成当前方块
    spawnPiece() {
        this.currentPiece = this.nextPiece;
        this.nextPiece = this.generatePiece();
        this.currentPiece.x = Math.floor((COLS - this.currentPiece.shape[0].length) / 2);
        this.currentPiece.y = 0;
        
        // 检查是否立即游戏结束
        if (this.checkCollision(this.currentPiece.x, this.currentPiece.y, this.currentPiece.shape)) {
            this.gameOver = true;
            this.isPlaying = false;
            document.getElementById('startBtn').disabled = false;
            document.getElementById('pauseBtn').disabled = true;
            alert('游戏结束！得分：' + this.score);
        }
        
        this.drawNextPiece();
    }
    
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
    }
    
    // 旋转方块
    rotate() {
        if (!this.currentPiece || this.paused) return;
        
        const shape = this.currentPiece.shape;
        const N = shape.length;
        const rotated = Array.from({ length: N }, () => Array(N).fill(0));
        
        for (let row = 0; row < N; row++) {
            for (let col = 0; col < N; col++) {
                rotated[col][N - 1 - row] = shape[row][col];
            }
        }
        
        // 墙踢测试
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
    }
    
    // 移动方块
    move(dir) {
        if (!this.currentPiece || this.paused) return;
        
        const newX = this.currentPiece.x + dir;
        if (!this.checkCollision(newX, this.currentPiece.y, this.currentPiece.shape)) {
            this.currentPiece.x = newX;
            this.draw();
        }
    }
    
    // 下落
    drop() {
        if (!this.currentPiece || this.paused) return;
        
        const newY = this.currentPiece.y + 1;
        if (!this.checkCollision(this.currentPiece.x, newY, this.currentPiece.shape)) {
            this.currentPiece.y = newY;
            this.draw();
        } else {
            this.lockPiece();
        }
    }
    
    // 硬降落
    hardDrop() {
        if (!this.currentPiece || this.paused) return;
        
        while (!this.checkCollision(this.currentPiece.x, this.currentPiece.y + 1, this.currentPiece.shape)) {
            this.currentPiece.y++;
            this.score += 2;
        }
        this.lockPiece();
        this.updateUI();
    }
    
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
    }
    
    // 消除行
    clearLines() {
        let linesCleared = 0;
        
        for (let row = ROWS - 1; row >= 0; row--) {
            if (this.board[row].every(cell => cell !== 0)) {
                this.board.splice(row, 1);
                this.board.unshift(Array(COLS).fill(0));
                linesCleared++;
                row++; // 重新检查当前行
            }
        }
        
        if (linesCleared > 0) {
            this.lines += linesCleared;
            this.score += [0, 100, 300, 500, 800][linesCleared] * this.level;
            
            // 升级
            const newLevel = Math.floor(this.lines / 10) + 1;
            if (newLevel > this.level) {
                this.level = newLevel;
                this.dropInterval = Math.max(100, 1000 - (this.level - 1) * 100);
            }
            
            this.updateUI();
        }
    }
    
    // 暂停/继续
    togglePause() {
        if (!this.isPlaying || this.gameOver) return;
        
        this.paused = !this.paused;
        document.getElementById('pauseBtn').textContent = this.paused ? '继续' : '暂停';
        
        if (!this.paused) {
            this.lastDrop = performance.now();
            this.gameLoop();
        }
    }
    
    // 重置游戏
    reset() {
        if (this.animationId) {
            cancelAnimationFrame(this.animationId);
        }
        this.init();
        this.draw();
        document.getElementById('startBtn').disabled = false;
        document.getElementById('pauseBtn').disabled = true;
        document.getElementById('pauseBtn').textContent = '暂停';
    }
    
    // 更新 UI
    updateUI() {
        document.getElementById('score').textContent = this.score;
        document.getElementById('level').textContent = this.level;
        document.getElementById('lines').textContent = this.lines;
    }
    
    // 绘制
    draw() {
        // 清空画布
        this.ctx.fillStyle = '#0a0a1a';
        this.ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);
        
        // 绘制网格
        this.ctx.strokeStyle = 'rgba(0, 212, 255, 0.1)';
        for (let x = 0; x <= COLS; x++) {
            this.ctx.beginPath();
            this.ctx.moveTo(x * BLOCK_SIZE, 0);
            this.ctx.lineTo(x * BLOCK_SIZE, ROWS * BLOCK_SIZE);
            this.ctx.stroke();
        }
        for (let y = 0; y <= ROWS; y++) {
            this.ctx.beginPath();
            this.ctx.moveTo(0, y * BLOCK_SIZE);
            this.ctx.lineTo(COLS * BLOCK_SIZE, y * BLOCK_SIZE);
            this.ctx.stroke();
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
    }
    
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
    }
    
    // 绘制下一个方块
    drawNextPiece() {
        this.nextCtx.fillStyle = '#0a0a1a';
        this.nextCtx.fillRect(0, 0, this.nextCanvas.width, this.nextCanvas.height);
        
        if (!this.nextPiece) return;
        
        const { shape, type } = this.nextPiece;
        const blockSize = 20;
        const offsetX = (this.nextCanvas.width - shape[0].length * blockSize) / 2;
        const offsetY = (this.nextCanvas.height - shape.length * blockSize) / 2;
        
        for (let row = 0; row < shape.length; row++) {
            for (let col = 0; col < shape[row].length; col++) {
                if (shape[row][col]) {
                    this.nextCtx.fillStyle = COLORS[type];
                    this.nextCtx.fillRect(
                        offsetX + col * blockSize + 1,
                        offsetY + row * blockSize + 1,
                        blockSize - 2,
                        blockSize - 2
                    );
                }
            }
        }
    }
    
    // 游戏主循环
    gameLoop(timestamp = 0) {
        if (!this.isPlaying || this.paused || this.gameOver) return;
        
        const deltaTime = timestamp - this.lastDrop;
        
        if (deltaTime >= this.dropInterval) {
            this.drop();
            this.lastDrop = timestamp;
        }
        
        this.animationId = requestAnimationFrame((t) => this.gameLoop(t));
    }
}

// 初始化游戏
let game;

document.addEventListener('DOMContentLoaded', () => {
    game = new TetrisGame('gameCanvas', 'nextCanvas');
    
    // 按钮事件
    document.getElementById('startBtn').addEventListener('click', () => game.start());
    document.getElementById('pauseBtn').addEventListener('click', () => game.togglePause());
    document.getElementById('resetBtn').addEventListener('click', () => game.reset());
    
    // 键盘事件
    document.addEventListener('keydown', (e) => {
        if (!game.isPlaying || game.paused) return;
        
        switch (e.key) {
            case 'ArrowLeft':
                game.move(-1);
                break;
            case 'ArrowRight':
                game.move(1);
                break;
            case 'ArrowUp':
                game.rotate();
                break;
            case 'ArrowDown':
                game.drop();
                break;
            case ' ':
                e.preventDefault();
                game.hardDrop();
                break;
        }
    });
});

// 导出给微信小程序使用
if (typeof module !== 'undefined' && module.exports) {
    module.exports = { TetrisGame, COLS, ROWS, COLORS, SHAPES };
}
