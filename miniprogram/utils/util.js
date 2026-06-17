/**
 * 工具函数
 */

/**
 * 格式化日期
 */
function formatDate(date, fmt = 'YYYY-MM-DD') {
    if (!date) return '';
    // 如果是数字（时间戳）或字符串，转换为 Date 对象
    if (typeof date === 'number' || typeof date === 'string') {
        date = new Date(date);
    }
    // 处理可能在某些返回结果中的云开发特定日期格式或者非法格式
    if (!(date instanceof Date) || isNaN(date.getTime())) {
        return '';
    }

    const o = {
        'YYYY': date.getFullYear(),
        'MM': String(date.getMonth() + 1).padStart(2, '0'),
        'DD': String(date.getDate()).padStart(2, '0'),
        'HH': String(date.getHours()).padStart(2, '0'),
        'mm': String(date.getMinutes()).padStart(2, '0'),
        'ss': String(date.getSeconds()).padStart(2, '0'),
    };

    let result = fmt;
    Object.keys(o).forEach(k => {
        result = result.replace(k, o[k]);
    });
    return result;
}

/**
 * 获取友好的日期显示
 */
function friendlyDate(date) {
    if (!date) return '';
    // 兼容数字或字符串
    if (typeof date === 'number' || typeof date === 'string') {
        date = new Date(date);
    }
    // 若转换失败或非正规 Date
    if (!(date instanceof Date) || isNaN(date.getTime())) {
        return '';
    }
    
    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const target = new Date(date.getFullYear(), date.getMonth(), date.getDate());
    const diff = (today - target) / (1000 * 60 * 60 * 24);

    if (diff === 0) return '今天';
    if (diff === 1) return '昨天';
    if (diff === 2) return '前天';
    if (diff < 7) return `${diff}天前`;

    const year = date.getFullYear();
    const month = date.getMonth() + 1;
    const day = date.getDate();

    if (year === now.getFullYear()) {
        return `${month}月${day}日`;
    }
    return `${year}年${month}月${day}日`;
}

/**
 * 获取月份范围 (起止时间)
 */
function getMonthRange(year, month) {
    const start = new Date(year, month - 1, 1);
    const end = new Date(year, month, 0, 23, 59, 59, 999);
    return { start, end };
}

/**
 * 金额格式化 (分 → 元)
 */
function formatAmount(fen) {
    if (!fen && fen !== 0) return '0.00';
    return (fen / 100).toFixed(2);
}

/**
 * 金额格式化带符号
 */
function formatAmountWithSign(fen, type) {
    const yuan = formatAmount(Math.abs(fen));
    return type === 'income' ? `+${yuan}` : `-${yuan}`;
}

/**
 * 元转分
 */
function yuanToFen(yuan) {
    return Math.round(parseFloat(yuan) * 100);
}

/**
 * 防抖
 */
function debounce(fn, delay = 300) {
    let timer = null;
    return function (...args) {
        if (timer) clearTimeout(timer);
        timer = setTimeout(() => {
            fn.apply(this, args);
            timer = null;
        }, delay);
    };
}

/**
 * 生成随机邀请码 (6位)
 */
function generateInviteCode() {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    let code = '';
    for (let i = 0; i < 6; i++) {
        code += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    return code;
}

/**
 * 将 cloud:// 地址转换为可用在任意端的 https:// 地址（主要修复 Windows/PC 端的路径解析 Bug）
 */
function convertCloudToHttp(url) {
    if (!url || typeof url !== 'string') return url;
    if (url.startsWith('cloud://')) {
        // Example format: cloud://environment.bucket/avatars/file.png
        const parts = url.replace('cloud://', '').split('/');
        const domainParts = parts[0].split('.');
        if (domainParts.length >= 2) {
            // The second segment contains the bucket ID.
            const bucket = domainParts[1];
            parts.shift(); // remove domain
            const path = parts.join('/');
            return `https://${bucket}.tcb.qcloud.la/${path}`;
        }
    }
    return url;
}

/**
 * 显示加载提示
 */
function showLoading(title = '加载中...') {
    wx.showLoading({ title, mask: true });
}

function hideLoading() {
    wx.hideLoading();
}

function showToast(title, icon = 'none') {
    wx.showToast({ title, icon, duration: 2000 });
}

function showSuccess(title) {
    wx.showToast({ title, icon: 'success', duration: 1500 });
}

function showError(title) {
    wx.showToast({ title, icon: 'error', duration: 2000 });
}

module.exports = {
    formatDate,
    friendlyDate,
    getMonthRange,
    formatAmount,
    formatAmountWithSign,
    yuanToFen,
    debounce,
    generateInviteCode,
    convertCloudToHttp,
    showLoading,
    hideLoading,
    showToast,
    showSuccess,
    showError,
};
