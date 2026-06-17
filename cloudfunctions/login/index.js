// 云函数入口 - login
const cloud = require('wx-server-sdk');
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });
const db = cloud.database();

exports.main = async (event, context) => {
    const wxContext = cloud.getWXContext();
    const openid = wxContext.OPENID;
    const { action, data } = event;

    // 更新用户资料
    if (action === 'updateProfile') {
        const { nickName, avatarUrl } = data;
        const userRes = await db.collection('users').where({ _openid: openid }).get();

        if (userRes.data.length > 0) {
            await db.collection('users').where({ _openid: openid }).update({
                data: {
                    nickName,
                    avatarUrl,
                    updatedAt: db.serverDate(),
                },
            });

            // 更新家庭成员列表中的信息
            const user = userRes.data[0];
            if (user.familyId) {
                const familyRes = await db.collection('families').doc(user.familyId).get();
                if (familyRes.data) {
                    const members = familyRes.data.members || [];
                    const idx = members.findIndex(m => m.openid === openid);
                    if (idx >= 0) {
                        members[idx].nickName = nickName;
                        members[idx].avatarUrl = avatarUrl;
                        await db.collection('families').doc(user.familyId).update({
                            data: { members },
                        });
                    }
                }
            }
        } else {
            await db.collection('users').add({
                data: {
                    _openid: openid,
                    nickName,
                    avatarUrl,
                    familyId: null,
                    lastLedgerId: null,
                    createdAt: db.serverDate(),
                    updatedAt: db.serverDate(),
                },
            });
        }

        return { openid, success: true };
    }

    // 默认登录逻辑
    const userRes = await db.collection('users').where({ _openid: openid }).get();

    if (userRes.data.length === 0) {
        // 新用户，创建记录
        await db.collection('users').add({
            data: {
                _openid: openid,
                nickName: '',
                avatarUrl: '',
                familyId: null,
                lastLedgerId: null,
                createdAt: db.serverDate(),
                updatedAt: db.serverDate(),
            },
        });
    }

    return { openid };
};
