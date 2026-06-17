// 云函数入口 - statistics (统计聚合)
const cloud = require('wx-server-sdk');
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });
const db = cloud.database();
const _ = db.command;
const $ = db.command.aggregate;

exports.main = async (event, context) => {
    const wxContext = cloud.getWXContext();
    const openid = wxContext.OPENID;
    const { action, data } = event;

    switch (action) {
        case 'monthSummary':
            return await monthSummary(data);
        case 'categoryBreakdown':
            return await categoryBreakdown(data);
        case 'trendData':
            return await trendData(data);
        default:
            return { success: false, message: '未知操作' };
    }
};

// 月度汇总
async function monthSummary(data) {
    const { familyId, year, month } = data;
    const start = new Date(year, month - 1, 1);
    const end = new Date(year, month, 0, 23, 59, 59, 999);

    const res = await db.collection('transactions')
        .aggregate()
        .match({
            familyId,
            date: _.gte(start).and(_.lte(end)),
        })
        .group({
            _id: '$type',
            total: $.sum('$amount'),
            count: $.sum(1),
        })
        .end();

    let totalIncome = 0;
    let totalExpense = 0;
    let incomeCount = 0;
    let expenseCount = 0;

    res.list.forEach(item => {
        if (item._id === 'income') {
            totalIncome = item.total;
            incomeCount = item.count;
        } else {
            totalExpense = item.total;
            expenseCount = item.count;
        }
    });

    return {
        success: true,
        data: {
            totalIncome,
            totalExpense,
            balance: totalIncome - totalExpense,
            incomeCount,
            expenseCount,
        },
    };
}

// 分类细分
async function categoryBreakdown(data) {
    const { familyId, year, month, type } = data;
    const start = new Date(year, month - 1, 1);
    const end = new Date(year, month, 0, 23, 59, 59, 999);

    const res = await db.collection('transactions')
        .aggregate()
        .match({
            familyId,
            type: type || 'expense',
            date: _.gte(start).and(_.lte(end)),
        })
        .group({
            _id: '$categoryId',
            categoryName: $.first('$categoryName'),
            categoryIcon: $.first('$categoryIcon'),
            total: $.sum('$amount'),
            count: $.sum(1),
        })
        .sort({ total: -1 })
        .end();

    return { success: true, data: res.list };
}

// 趋势数据
async function trendData(data) {
    const { familyId, year, month, type } = data;
    const start = new Date(year, month - 1, 1);
    const end = new Date(year, month, 0, 23, 59, 59, 999);

    const res = await db.collection('transactions')
        .aggregate()
        .match({
            familyId,
            type: type || 'expense',
            date: _.gte(start).and(_.lte(end)),
        })
        .group({
            _id: $.dayOfMonth('$date'),
            total: $.sum('$amount'),
            count: $.sum(1),
        })
        .sort({ _id: 1 })
        .end();

    return { success: true, data: res.list };
}
