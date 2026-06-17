/**
 * 分类数据 - 预定义的收支分类
 */

const expenseCategories = [
    { id: 'e01', icon: '🍜', name: '餐饮美食', color: '#FF6B6B' },
    { id: 'e02', icon: '🛒', name: '日用百货', color: '#FF8E53' },
    { id: 'e03', icon: '🚗', name: '交通出行', color: '#FDCB6E' },
    { id: 'e04', icon: '🏠', name: '住房物业', color: '#6C5CE7' },
    { id: 'e05', icon: '💧', name: '水电燃气', color: '#0984E3' },
    { id: 'e06', icon: '📱', name: '通讯网络', color: '#00CEC9' },
    { id: 'e07', icon: '🎬', name: '休闲娱乐', color: '#E17055' },
    { id: 'e08', icon: '🏥', name: '医疗健康', color: '#00B894' },
    { id: 'e09', icon: '📚', name: '学习教育', color: '#0984E3' },
    { id: 'e10', icon: '👶', name: '母婴育儿', color: '#FD79A8' },
    { id: 'e11', icon: '👔', name: '服饰装扮', color: '#A29BFE' },
    { id: 'e12', icon: '🎁', name: '人情礼金', color: '#E84393' },
    { id: 'e13', icon: '🐱', name: '宠物相关', color: '#FDCB6E' },
    { id: 'e14', icon: '🏃', name: '运动健身', color: '#00B894' },
    { id: 'e15', icon: '✈️', name: '旅行度假', color: '#74B9FF' },
    { id: 'e16', icon: '🔧', name: '维修保养', color: '#636E72' },
    { id: 'e17', icon: '🏦', name: '金融保险', color: '#2D3436' },
    { id: 'e18', icon: '📦', name: '其他支出', color: '#B2BEC3' },
];

const incomeCategories = [
    { id: 'i01', icon: '💰', name: '工资薪酬', color: '#00B894' },
    { id: 'i02', icon: '🏆', name: '奖金补贴', color: '#FDCB6E' },
    { id: 'i03', icon: '💼', name: '兼职副业', color: '#6C5CE7' },
    { id: 'i04', icon: '📈', name: '投资理财', color: '#0984E3' },
    { id: 'i05', icon: '🏘️', name: '房屋租金', color: '#E17055' },
    { id: 'i06', icon: '🧧', name: '红包礼金', color: '#E84393' },
    { id: 'i07', icon: '💵', name: '报销退款', color: '#00CEC9' },
    { id: 'i08', icon: '📦', name: '其他收入', color: '#B2BEC3' },
];

/**
 * 根据ID获取分类信息
 */
function getCategoryById(id) {
    return [...expenseCategories, ...incomeCategories].find(c => c.id === id) || null;
}

/**
 * 根据类型获取分类列表
 */
function getCategoriesByType(type) {
    return type === 'income' ? incomeCategories : expenseCategories;
}

module.exports = {
    expenseCategories,
    incomeCategories,
    getCategoryById,
    getCategoriesByType,
};
