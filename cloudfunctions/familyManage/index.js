// 云函数入口 - familyManage
const cloud = require('wx-server-sdk');
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });
const db = cloud.database();

exports.main = async (event, context) => {
    const wxContext = cloud.getWXContext();
    const openid = wxContext.OPENID;
    const { action, data } = event;

    switch (action) {
        case 'create':
            return await createFamily(openid, data);
        case 'join':
            return await joinFamily(openid, data);
        case 'leave':
            return await leaveFamily(openid);
        case 'getMembers':
            return await getMembers(openid, data);
        default:
            return { success: false, message: '未知操作' };
    }
};

// 创建家庭
async function createFamily(openid, data) {
    // 检查是否已有家庭
    const userRes = await db.collection('users').where({ _openid: openid }).get();
    if (userRes.data.length > 0 && userRes.data[0].familyId) {
        return { success: false, message: '你已经加入了一个家庭' };
    }

    const user = userRes.data[0] || {};
    const inviteCode = generateCode();

    // 创建家庭
    const familyRes = await db.collection('families').add({
        data: {
            name: data.name,
            inviteCode,
            ownerId: openid,
            members: [
                {
                    openid,
                    nickName: user.nickName || '创建者',
                    avatarUrl: user.avatarUrl || '',
                    role: 'owner',
                },
            ],
            createdAt: db.serverDate(),
        },
    });

    const familyId = familyRes._id;

    // 更新用户
    await db.collection('users').where({ _openid: openid }).update({
        data: { familyId, updatedAt: db.serverDate() },
    });

    // 自动创建默认账本
    await db.collection('ledgers').add({
        data: {
            familyId,
            name: '日常开支',
            icon: '📒',
            color: '#FF6B6B',
            isDefault: true,
            createdBy: openid,
            createdAt: db.serverDate(),
        },
    });

    // 获取完整的家庭数据
    const family = await db.collection('families').doc(familyId).get();

    return { success: true, family: family.data };
}

// 加入家庭
async function joinFamily(openid, data) {
    const { inviteCode } = data;

    // 检查是否已有家庭
    const userRes = await db.collection('users').where({ _openid: openid }).get();
    if (userRes.data.length > 0 && userRes.data[0].familyId) {
        return { success: false, message: '你已经加入了一个家庭，请先退出' };
    }

    const user = userRes.data[0] || {};

    // 查找家庭
    const familyRes = await db.collection('families').where({ inviteCode }).get();
    if (familyRes.data.length === 0) {
        return { success: false, message: '邀请码无效' };
    }

    const family = familyRes.data[0];

    // 检查是否已是成员
    if (family.members.some(m => m.openid === openid)) {
        return { success: false, message: '你已经是该家庭成员' };
    }

    // 添加成员
    const newMember = {
        openid,
        nickName: user.nickName || '新成员',
        avatarUrl: user.avatarUrl || '',
        role: 'member',
    };

    await db.collection('families').doc(family._id).update({
        data: {
            members: db.command.push(newMember),
        },
    });

    // 更新用户
    await db.collection('users').where({ _openid: openid }).update({
        data: { familyId: family._id, updatedAt: db.serverDate() },
    });

    // 获取更新后的家庭数据
    const updatedFamily = await db.collection('families').doc(family._id).get();

    return { success: true, family: updatedFamily.data };
}

// 退出家庭
async function leaveFamily(openid) {
    const userRes = await db.collection('users').where({ _openid: openid }).get();
    if (userRes.data.length === 0 || !userRes.data[0].familyId) {
        return { success: false, message: '你还没有加入家庭' };
    }

    const familyId = userRes.data[0].familyId;
    const familyRes = await db.collection('families').doc(familyId).get();
    const family = familyRes.data;

    // 如果是创建者且还有其他成员，转移所有权
    if (family.ownerId === openid) {
        const otherMembers = family.members.filter(m => m.openid !== openid);
        if (otherMembers.length > 0) {
            // 转移给第一个成员
            otherMembers[0].role = 'owner';
            await db.collection('families').doc(familyId).update({
                data: {
                    ownerId: otherMembers[0].openid,
                    members: otherMembers,
                },
            });
        } else {
            // 没有其他成员，删除家庭
            await db.collection('families').doc(familyId).remove();
        }
    } else {
        // 普通成员退出
        const updatedMembers = family.members.filter(m => m.openid !== openid);
        await db.collection('families').doc(familyId).update({
            data: { members: updatedMembers },
        });
    }

    // 更新用户
    await db.collection('users').where({ _openid: openid }).update({
        data: { familyId: null, updatedAt: db.serverDate() },
    });

    return { success: true };
}

// 获取成员列表
async function getMembers(openid, data) {
    const { familyId } = data;
    const familyRes = await db.collection('families').doc(familyId).get();
    return { success: true, members: familyRes.data.members || [] };
}

// 生成邀请码
function generateCode() {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    let code = '';
    for (let i = 0; i < 6; i++) {
        code += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    return code;
}
