// 云函数入口 - adminOps (管理后台)
const cloud = require('wx-server-sdk');
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });
const db = cloud.database();
const _ = db.command;

// An empty allowlist denies all administrator requests.
const ADMIN_OPENIDS = (process.env.HOMELEDGER_ADMIN_OPENIDS || '')
    .split(',').map(id => id.trim()).filter(Boolean);

function isAdmin(openid) {
    return ADMIN_OPENIDS.includes(openid);
}

exports.main = async (event, context) => {
    const wxContext = cloud.getWXContext();
    const openid = wxContext.OPENID;
    const { action } = event;

    // 权限校验：只有管理员才能访问
    if (!isAdmin(openid)) {
        return { success: false, message: '无管理员权限', code: 'NO_PERMISSION' };
    }

    switch (action) {
        case 'getOverview':
            return await getOverview();
        case 'checkAdmin':
            return { success: true, isAdmin: true };
        default:
            return { success: false, message: '未知操作' };
    }
};

// 获取管理概览数据
async function getOverview() {
    try {
        // 1. 获取所有用户（分页获取，突破云函数端 100 条限制）
        const users = await getAllRecords('users');

        // 2. 获取所有家庭
        const families = await getAllRecords('families');

        // 3. 获取所有账本
        const ledgers = await getAllRecords('ledgers');

        // 4. 统计每个用户的交易记录数
        const userTransactionCounts = {};
        for (const user of users) {
            const countRes = await db.collection('transactions').where({
                _openid: user._openid,
            }).count();
            userTransactionCounts[user._openid] = countRes.total;
        }

        // 5. 构建家庭名称映射
        const familyMap = {};
        families.forEach(f => {
            familyMap[f._id] = f.name;
        });

        // 6. 构建账本家庭名映射
        const ledgerFamilyMap = {};
        ledgers.forEach(l => {
            ledgerFamilyMap[l._id] = familyMap[l.familyId] || '未知家庭';
        });

        // 7. 组装用户数据
        const userList = users.map(u => ({
            _id: u._id,
            openid: u._openid,
            nickName: u.nickName || '未设置',
            avatarUrl: u.avatarUrl || '',
            familyId: u.familyId || '',
            familyName: u.familyId ? (familyMap[u.familyId] || '未知家庭') : '未加入',
            createdAt: u.createdAt,
            transactionCount: userTransactionCounts[u._openid] || 0,
        }));

        // 8. 组装家庭数据
        const familyList = families.map(f => ({
            _id: f._id,
            name: f.name,
            inviteCode: f.inviteCode || '',
            memberCount: (f.members || []).length,
            members: (f.members || []).map(m => ({
                nickName: m.nickName || '未知',
                avatarUrl: m.avatarUrl || '',
                role: m.role || 'member',
            })),
            ownerId: f.ownerId,
            createdAt: f.createdAt,
        }));

        // 9. 组装账本数据
        const ledgerList = ledgers.map(l => ({
            _id: l._id,
            name: l.name,
            icon: l.icon || '📒',
            familyId: l.familyId,
            familyName: familyMap[l.familyId] || '未知家庭',
            isDefault: l.isDefault || false,
            createdAt: l.createdAt,
        }));

        return {
            success: true,
            data: {
                users: userList,
                families: familyList,
                ledgers: ledgerList,
                summary: {
                    totalUsers: userList.length,
                    totalFamilies: familyList.length,
                    totalLedgers: ledgerList.length,
                },
            },
        };
    } catch (err) {
        console.error('获取管理数据失败:', err);
        return { success: false, message: '获取数据失败' };
    }
}

// 分页获取所有记录（云函数端每次最多 100 条）
async function getAllRecords(collectionName) {
    const batchSize = 100;
    let all = [];
    let skip = 0;
    while (true) {
        const res = await db.collection(collectionName).skip(skip).limit(batchSize).get();
        all = all.concat(res.data);
        if (res.data.length < batchSize) break;
        skip += batchSize;
    }
    return all;
}
