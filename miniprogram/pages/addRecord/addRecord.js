const util = require('../../utils/util');
const categories = require('../../utils/categories');

const app = getApp();

// 安全计算表达式（不使用 eval）
function safeEval(expr) {
    // 移除空格
    expr = expr.replace(/\s/g, '');
    if (!expr) return NaN;

    // 验证只包含合法字符: 数字、运算符、小数点、括号
    if (!/^[\d+\-*/().]+$/.test(expr)) return NaN;

    // 检查括号匹配
    let depth = 0;
    for (const ch of expr) {
        if (ch === '(') depth++;
        if (ch === ')') depth--;
        if (depth < 0) return NaN;
    }
    if (depth !== 0) return NaN;

    try {
        return parseExpression(expr, 0).value;
    } catch (e) {
        return NaN;
    }
}

// 递归下降解析器
function parseExpression(expr, pos) {
    // expr -> term (('+' | '-') term)*
    let result = parseTerm(expr, pos);
    let val = result.value;
    pos = result.pos;

    while (pos < expr.length && (expr[pos] === '+' || expr[pos] === '-')) {
        const op = expr[pos];
        pos++;
        result = parseTerm(expr, pos);
        pos = result.pos;
        if (op === '+') val += result.value;
        else val -= result.value;
    }

    return { value: val, pos };
}

function parseTerm(expr, pos) {
    // term -> factor (('*' | '/') factor)*
    let result = parseFactor(expr, pos);
    let val = result.value;
    pos = result.pos;

    while (pos < expr.length && (expr[pos] === '*' || expr[pos] === '/')) {
        const op = expr[pos];
        pos++;
        result = parseFactor(expr, pos);
        pos = result.pos;
        if (op === '*') val *= result.value;
        else val /= result.value;
    }

    return { value: val, pos };
}

function parseFactor(expr, pos) {
    // factor -> '(' expr ')' | number
    if (expr[pos] === '(') {
        pos++; // skip '('
        const result = parseExpression(expr, pos);
        pos = result.pos;
        pos++; // skip ')'
        return { value: result.value, pos };
    }

    // 解析数字（包括负号开头的情况）
    let numStr = '';
    if (expr[pos] === '-' || expr[pos] === '+') {
        numStr += expr[pos];
        pos++;
    }
    while (pos < expr.length && (expr[pos] >= '0' && expr[pos] <= '9' || expr[pos] === '.')) {
        numStr += expr[pos];
        pos++;
    }

    if (!numStr || numStr === '-' || numStr === '+') {
        throw new Error('Invalid number');
    }

    return { value: parseFloat(numStr), pos };
}

Page({
    data: {
        // 类型切换
        type: 'expense',
        sliderLeft: 0,

        // 账本选择
        ledgers: [],
        selectedLedger: null,

        // 分类
        selectedCategory: null,

        // 金额
        amount: '0',
        hasDecimal: false,

        // 日期
        date: '',
        dateDisplay: '今天',

        // 备注
        note: '',

        // 状态
        submitting: false,

        // 编辑模式
        isEdit: false,
        editId: '',
        pageTitle: '记一笔',

        // 输入模式: 'simple' | 'expression'
        inputMode: 'simple',

        // 键盘按键（精简模式不含 del，del 在顶栏）
        keys: ['1', '2', '3', '4', '5', '6', '7', '8', '9', '.', '0', ''],
        expressionKeys: ['1', '2', '3', '+', '4', '5', '6', '-', '7', '8', '9', '*', '.', '0', '()', '/'],

        // 表达式预览结果
        previewResult: '',
    },

    async onLoad(options) {
        // 等待登录完成，确保 ledgers 已加载
        if (app.loginReady) await app.loginReady;

        const now = new Date();
        const dateStr = util.formatDate(now, 'YYYY-MM-DD');
        this.setData({
            date: dateStr,
            dateDisplay: '今天',
        });

        // 默认选中第一个分类
        const expenseList = categories.expenseCategories;
        if (expenseList.length > 0) {
            this.setData({ selectedCategory: expenseList[0] });
        }

        // 如果从首页传来了类型参数
        if (options && options.type) {
            this.setData({ type: options.type });
        }

        // 加载账本列表
        this.refreshLedgers();

        // 编辑模式：加载已有记录
        if (options && options.editId) {
            this.setData({
                isEdit: true,
                editId: options.editId,
                pageTitle: '修改记录',
            });
            wx.setNavigationBarTitle({ title: '修改记录' });
            await this.loadEditRecord(options.editId);
        }
    },

    onShow() {
        // 每次显示时刷新账本列表（可能在家庭页添加了新账本）
        this.refreshLedgers();
    },

    refreshLedgers() {
        const ledgers = app.globalData.ledgers || [];
        const currentLedgerId = app.globalData.currentLedgerId || '';
        // 找到上次使用的账本，或默认第一个
        let selectedLedger = ledgers.find(l => l._id === currentLedgerId) || (ledgers.length > 0 ? ledgers[0] : null);
        this.setData({ ledgers, selectedLedger });
    },

    // 加载编辑记录数据
    async loadEditRecord(id) {
        try {
            const db = wx.cloud.database();
            const res = await db.collection('transactions').doc(id).get();
            const record = res.data;

            // 转换金额：分→元
            const yuanAmount = (record.amount / 100).toString();
            const hasDecimal = yuanAmount.includes('.');

            // 查找分类
            const category = categories.getCategoryById(record.categoryId);

            // 查找账本
            const ledgers = this.data.ledgers;
            const selectedLedger = ledgers.find(l => l._id === record.ledgerId) || this.data.selectedLedger;

            // 格式化日期
            const recordDate = new Date(record.date);
            const dateStr = util.formatDate(recordDate, 'YYYY-MM-DD');

            this.setData({
                type: record.type,
                amount: yuanAmount,
                hasDecimal,
                selectedCategory: category || { id: record.categoryId, name: record.categoryName, icon: record.categoryIcon },
                date: dateStr,
                dateDisplay: util.friendlyDate(recordDate),
                note: record.note || '',
                selectedLedger,
            });
        } catch (err) {
            console.error('加载记录失败:', err);
            util.showError('加载失败');
        }
    },

    // 选择账本
    onLedgerSelect(e) {
        const idx = e.currentTarget.dataset.index;
        this.setData({ selectedLedger: this.data.ledgers[idx] });
    },

    // 切换类型
    switchType(e) {
        const type = e.currentTarget.dataset.type;
        const categoryList = categories.getCategoriesByType(type);
        this.setData({
            type,
            selectedCategory: categoryList[0] || null,
        });
    },

    // 选择分类
    onCategorySelect(e) {
        this.setData({ selectedCategory: e.detail.category });
    },

    // 切换输入模式
    toggleInputMode() {
        const newMode = this.data.inputMode === 'simple' ? 'expression' : 'simple';
        // 切换时重置金额
        this.setData({
            inputMode: newMode,
            amount: '0',
            hasDecimal: false,
            previewResult: '',
        });
    },

    // 数字键盘（精简模式）
    onKeyTap(e) {
        const key = e.currentTarget.dataset.key;

        if (this.data.inputMode === 'expression') {
            return this.onExprKeyTap(key);
        }

        let { amount, hasDecimal } = this.data;

        if (key === 'del') {
            if (amount.length <= 1) {
                amount = '0';
                hasDecimal = false;
            } else {
                if (amount[amount.length - 1] === '.') {
                    hasDecimal = false;
                }
                amount = amount.slice(0, -1);
            }
        } else if (key === '.') {
            if (!hasDecimal) {
                amount += '.';
                hasDecimal = true;
            }
        } else {
            // 限制小数点后两位
            if (hasDecimal) {
                const decimalPart = amount.split('.')[1] || '';
                if (decimalPart.length >= 2) return;
            }
            // 限制金额长度
            if (amount.replace('.', '').length >= 10) return;

            if (amount === '0' && key !== '.') {
                amount = key;
            } else {
                amount += key;
            }
        }

        this.setData({ amount, hasDecimal });
    },

    // 表达式键盘处理
    onExprKeyTap(key) {
        let { amount } = this.data;
        const operators = ['+', '-', '*', '/'];
        const lastChar = amount[amount.length - 1];

        if (key === 'del') {
            if (amount.length <= 1) {
                amount = '0';
            } else {
                amount = amount.slice(0, -1);
            }
        } else if (key === '()') {
            // 智能括号：根据上下文自动选择左括号或右括号
            let openCount = 0;
            let closeCount = 0;
            for (const ch of amount) {
                if (ch === '(') openCount++;
                if (ch === ')') closeCount++;
            }
            // 如果上一个字符是数字或右括号，且有未闭合的左括号，则添加右括号
            if (openCount > closeCount && (lastChar >= '0' && lastChar <= '9' || lastChar === ')')) {
                amount += ')';
            } else {
                // 否则添加左括号
                if (amount === '0') {
                    amount = '(';
                } else if (lastChar >= '0' && lastChar <= '9' || lastChar === ')') {
                    // 数字后加左括号时自动补乘号
                    amount += '*(';
                } else {
                    amount += '(';
                }
            }
        } else if (operators.includes(key)) {
            if (amount === '0' && key === '-') {
                // 允许负号开头
                amount = '-';
            } else if (amount === '0') {
                // 忽略其他运算符在开头
                return;
            } else if (operators.includes(lastChar)) {
                // 替换最后一个运算符
                amount = amount.slice(0, -1) + key;
            } else {
                amount += key;
            }
        } else if (key === '.') {
            // 找到当前数字段（从最后一个运算符或括号之后的部分）
            const currentNumMatch = amount.match(/[\d.]*$/);
            const currentNum = currentNumMatch ? currentNumMatch[0] : '';
            if (!currentNum.includes('.')) {
                if (!lastChar || operators.includes(lastChar) || lastChar === '(') {
                    amount += '0.';
                } else {
                    amount += '.';
                }
            }
        } else {
            // 数字键
            if (amount === '0') {
                amount = key;
            } else if (lastChar === ')') {
                // 右括号后输入数字，自动补乘号
                amount += '*' + key;
            } else {
                amount += key;
            }
        }

        // 限制表达式长度
        if (amount.length > 50) return;

        // 计算预览结果
        let previewResult = '';
        const evalResult = safeEval(amount);
        if (!isNaN(evalResult) && isFinite(evalResult) && evalResult > 0) {
            // 只有当表达式包含运算符时才显示预览
            if (/[+\-*/]/.test(amount.replace(/^-/, ''))) {
                previewResult = '= ' + evalResult.toFixed(2);
            }
        }

        this.setData({ amount, previewResult });
    },

    // 选择日期
    onDateChange(e) {
        const date = e.detail.value;
        const d = new Date(date);
        this.setData({
            date: date,
            dateDisplay: util.friendlyDate(d),
        });
    },

    // 备注输入
    onNoteInput(e) {
        this.setData({ note: e.detail.value });
    },

    // 提交记录
    async onSubmit() {
        const { type, amount, selectedCategory, date, note, submitting, inputMode, isEdit, editId } = this.data;

        if (submitting) return;

        if (!selectedCategory) {
            return util.showToast('请选择分类');
        }

        let amountNum;
        let finalNote = note.trim();

        if (inputMode === 'expression') {
            // 表达式模式：计算结果
            amountNum = safeEval(amount);
            if (isNaN(amountNum) || !isFinite(amountNum)) {
                return util.showToast('表达式有误');
            }
            amountNum = Math.round(amountNum * 100) / 100; // 保留两位小数

            // 如果表达式包含运算符，追加到备注
            if (/[+\-*/()]/.test(amount.replace(/^-/, ''))) {
                const exprNote = `[${amount}=${amountNum}]`;
                finalNote = finalNote ? `${finalNote} ${exprNote}` : exprNote;
            }
        } else {
            amountNum = parseFloat(amount);
        }

        if (!amountNum || amountNum <= 0) {
            return util.showToast('请输入金额');
        }

        const familyInfo = app.globalData.familyInfo;
        if (!familyInfo) {
            return util.showToast('请先加入家庭');
        }

        this.setData({ submitting: true });
        util.showLoading(isEdit ? '修改中...' : '保存中...');

        try {
            if (isEdit) {
                // 编辑模式：调用 update
                await wx.cloud.callFunction({
                    name: 'ledgerOps',
                    data: {
                        action: 'update',
                        data: {
                            id: editId,
                            type,
                            amount: util.yuanToFen(amountNum),
                            categoryId: selectedCategory.id,
                            categoryName: selectedCategory.name,
                            categoryIcon: selectedCategory.icon,
                            note: finalNote,
                            date: new Date(date),
                            ledgerId: this.data.selectedLedger ? this.data.selectedLedger._id : '',
                            ledgerName: this.data.selectedLedger ? this.data.selectedLedger.name : '',
                        },
                    },
                });
            } else {
                // 新增模式
                await wx.cloud.callFunction({
                    name: 'ledgerOps',
                    data: {
                        action: 'add',
                        data: {
                            familyId: familyInfo._id,
                            ledgerId: this.data.selectedLedger ? this.data.selectedLedger._id : '',
                            ledgerName: this.data.selectedLedger ? this.data.selectedLedger.name : '',
                            type,
                            amount: util.yuanToFen(amountNum),
                            categoryId: selectedCategory.id,
                            categoryName: selectedCategory.name,
                            categoryIcon: selectedCategory.icon,
                            note: finalNote,
                            date: new Date(date),
                        },
                    },
                });

                // 更新最后使用的账本
                if (app.globalData.userInfo) {
                    app.globalData.userInfo.lastLedgerId = familyInfo._id;
                }
            }

            util.hideLoading();
            util.showSuccess(isEdit ? '修改成功' : '记录成功');

            setTimeout(() => {
                wx.navigateBack();
            }, 1000);
        } catch (err) {
            console.error(isEdit ? '修改失败:' : '记录失败:', err);
            util.hideLoading();
            util.showError(isEdit ? '修改失败' : '记录失败');
            this.setData({ submitting: false });
        }
    },
});
