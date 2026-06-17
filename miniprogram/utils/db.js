/**
 * 云数据库操作封装
 */

function getDb() {
    return wx.cloud.database();
}

function getCollection(name) {
    return getDb().collection(name);
}

const _ = wx.cloud.database().command;
const $ = wx.cloud.database().command.aggregate;

/**
 * 实时数据监听工厂
 * @param {string} collectionName 集合名
 * @param {object} filter 查询条件
 * @param {function} onChange 变化回调
 * @returns {object} watcher 对象 (调用 .close() 停止监听)
 */
function watchCollection(collectionName, filter, onChange) {
    const watcher = getCollection(collectionName)
        .where(filter)
        .watch({
            onChange: function (snapshot) {
                if (onChange) {
                    onChange({
                        docs: snapshot.docs,
                        docChanges: snapshot.docChanges,
                        type: snapshot.type,
                    });
                }
            },
            onError: function (err) {
                console.error(`监听 ${collectionName} 出错:`, err);
            },
        });
    return watcher;
}

/**
 * 分页查询
 */
async function queryWithPaging(collectionName, filter, orderBy, pageSize = 20, skip = 0) {
    let query = getCollection(collectionName).where(filter);

    if (orderBy) {
        query = query.orderBy(orderBy.field, orderBy.order || 'desc');
    }

    const res = await query.skip(skip).limit(pageSize).get();
    return res.data;
}

/**
 * 获取所有匹配记录（自动分页，突破小程序端单次 20 条限制）
 * @param {string} collectionName 集合名称
 * @param {object} filter 查询条件
 * @param {object} [orderBy] 排序，如 { field: 'date', order: 'desc' }
 * @returns {Promise<Array>} 所有匹配的记录
 */
async function getAll(collectionName, filter, orderBy) {
    const batchSize = 20; // 小程序端单次上限
    let all = [];
    let skip = 0;

    while (true) {
        let query = getCollection(collectionName).where(filter);
        if (orderBy) {
            query = query.orderBy(orderBy.field, orderBy.order || 'desc');
        }
        const res = await query.skip(skip).limit(batchSize).get();
        all = all.concat(res.data);
        if (res.data.length < batchSize) {
            break;
        }
        skip += batchSize;
    }

    return all;
}

/**
 * 获取当月交易汇总
 */
async function getMonthSummary(familyId, year, month) {
    const start = new Date(year, month - 1, 1);
    const end = new Date(year, month, 0, 23, 59, 59, 999);

    const data = await getAll('transactions', {
        familyId: familyId,
        date: _.gte(start).and(_.lte(end)),
    });

    // data 已由 getAll 获取全部记录
    let totalIncome = 0;
    let totalExpense = 0;

    data.forEach(item => {
        if (item.type === 'income') {
            totalIncome += item.amount;
        } else {
            totalExpense += item.amount;
        }
    });

    return {
        totalIncome,
        totalExpense,
        balance: totalIncome - totalExpense,
        count: data.length,
    };
}

module.exports = {
    getDb,
    getCollection,
    _,
    $,
    watchCollection,
    queryWithPaging,
    getAll,
    getMonthSummary,
};
