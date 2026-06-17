// 云函数入口 - ledgerOps (记账 + 账本管理)
const cloud = require('wx-server-sdk');
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });
const db = cloud.database();

exports.main = async (event, context) => {
    const wxContext = cloud.getWXContext();
    const openid = wxContext.OPENID;
    const { action, data } = event;

    switch (action) {
        // 交易操作
        case 'add':
            return await addTransaction(openid, data);
        case 'update':
            return await updateTransaction(openid, data);
        case 'delete':
            return await deleteTransaction(openid, data);
        // 账本操作
        case 'createLedger':
            return await createLedger(openid, data);
        case 'renameLedger':
            return await renameLedger(openid, data);
        case 'deleteLedger':
            return await deleteLedger(openid, data);
        case 'listLedgers':
            return await listLedgers(openid, data);
        default:
            return { success: false, message: '未知操作' };
    }
};

// ==================== 交易操作 ====================

async function addTransaction(openid, data) {
    const userRes = await db.collection('users').where({ _openid: openid }).get();
    if (userRes.data.length === 0) {
        return { success: false, message: '用户不存在' };
    }

    const user = userRes.data[0];
    if (user.familyId !== data.familyId) {
        return { success: false, message: '无权操作该家庭账本' };
    }

    const transaction = {
        _openid: openid,
        familyId: data.familyId,
        ledgerId: data.ledgerId || '',
        ledgerName: data.ledgerName || '',
        type: data.type,
        amount: data.amount,
        categoryId: data.categoryId,
        categoryName: data.categoryName,
        categoryIcon: data.categoryIcon,
        note: data.note || '',
        date: data.date ? new Date(data.date) : db.serverDate(),
        creatorName: user.nickName || '未知',
        creatorAvatar: user.avatarUrl || '',
        createdAt: db.serverDate(),
        updatedAt: db.serverDate(),
    };

    const res = await db.collection('transactions').add({ data: transaction });

    // 更新用户最后使用的账本
    await db.collection('users').where({ _openid: openid }).update({
        data: {
            lastLedgerId: data.ledgerId || data.familyId,
            currentLedgerId: data.ledgerId || '',
            updatedAt: db.serverDate(),
        },
    });

    return { success: true, id: res._id };
}

async function updateTransaction(openid, data) {
    const { id, ...updateData } = data;

    const txRes = await db.collection('transactions').doc(id).get();
    const tx = txRes.data;

    if (tx._openid !== openid) {
        const familyRes = await db.collection('families').doc(tx.familyId).get();
        if (familyRes.data.ownerId !== openid) {
            return { success: false, message: '无权修改此记录' };
        }
    }

    const allowedFields = ['type', 'amount', 'categoryId', 'categoryName', 'categoryIcon', 'note', 'date', 'ledgerId', 'ledgerName'];
    const updates = {};
    allowedFields.forEach(f => {
        if (updateData[f] !== undefined) {
            updates[f] = updateData[f];
        }
    });
    updates.updatedAt = db.serverDate();

    await db.collection('transactions').doc(id).update({ data: updates });

    return { success: true };
}

async function deleteTransaction(openid, data) {
    const { id } = data;

    const txRes = await db.collection('transactions').doc(id).get();
    const tx = txRes.data;

    if (tx._openid !== openid) {
        const familyRes = await db.collection('families').doc(tx.familyId).get();
        if (familyRes.data.ownerId !== openid) {
            return { success: false, message: '无权删除此记录' };
        }
    }

    await db.collection('transactions').doc(id).remove();

    return { success: true };
}

// ==================== 账本操作 ====================

async function createLedger(openid, data) {
    // 验证用户属于该家庭
    const userRes = await db.collection('users').where({ _openid: openid }).get();
    if (userRes.data.length === 0) return { success: false, message: '用户不存在' };

    const user = userRes.data[0];
    if (user.familyId !== data.familyId) {
        return { success: false, message: '无权操作' };
    }

    // 检查账本数量上限（每个家庭最多10个）
    const countRes = await db.collection('ledgers').where({ familyId: data.familyId }).count();
    if (countRes.total >= 10) {
        return { success: false, message: '每个家庭最多10个账本' };
    }

    const ledger = {
        familyId: data.familyId,
        name: data.name,
        icon: data.icon || '📒',
        color: data.color || '#FF6B6B',
        isDefault: false,
        createdBy: openid,
        createdAt: db.serverDate(),
    };

    const res = await db.collection('ledgers').add({ data: ledger });

    return { success: true, ledgerId: res._id, ledger: { ...ledger, _id: res._id } };
}

async function renameLedger(openid, data) {
    const userRes = await db.collection('users').where({ _openid: openid }).get();
    const user = userRes.data[0];
    if (!user) return { success: false, message: '用户不存在' };

    const ledgerRes = await db.collection('ledgers').doc(data.ledgerId).get();
    const ledger = ledgerRes.data;

    if (user.familyId !== ledger.familyId) {
        return { success: false, message: '无权操作' };
    }

    await db.collection('ledgers').doc(data.ledgerId).update({
        data: { name: data.name },
    });

    // 同步更新已有交易记录的 ledgerName
    // 注意：云函数环境下 where+update 一次最多更新 1000 条
    await db.collection('transactions').where({
        ledgerId: data.ledgerId,
    }).update({
        data: { ledgerName: data.name },
    });

    return { success: true };
}

async function deleteLedger(openid, data) {
    const userRes = await db.collection('users').where({ _openid: openid }).get();
    const user = userRes.data[0];
    if (!user) return { success: false, message: '用户不存在' };

    const ledgerRes = await db.collection('ledgers').doc(data.ledgerId).get();
    const ledger = ledgerRes.data;

    if (user.familyId !== ledger.familyId) {
        return { success: false, message: '无权操作' };
    }

    if (ledger.isDefault) {
        return { success: false, message: '默认账本不能删除' };
    }

    // 检查账本下是否有记录
    const txCount = await db.collection('transactions').where({ ledgerId: data.ledgerId }).count();
    if (txCount.total > 0) {
        return { success: false, message: `该账本下还有 ${txCount.total} 条记录，请先清空` };
    }

    await db.collection('ledgers').doc(data.ledgerId).remove();

    return { success: true };
}

async function listLedgers(openid, data) {
    const res = await db.collection('ledgers').where({
        familyId: data.familyId,
    }).orderBy('createdAt', 'asc').get();

    return { success: true, ledgers: res.data };
}
