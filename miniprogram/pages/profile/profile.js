const util = require('../../utils/util');

const app = getApp();

Page({
    data: {
        userInfo: null,
        hasUserInfo: false,
        familyName: '',
        totalRecords: 0,
        joinDays: 0,
        loading: true,

        // 管理员
        isAdmin: false,

        // 编辑资料弹窗
        showEditModal: false,
        editNickName: '',
        editAvatarUrl: '',
    },

    onLoad() { },

    onShow() {
        if (typeof this.getTabBar === 'function' && this.getTabBar()) {
            this.getTabBar().setData({ selected: 3 });
        }
        this.loadData();
    },

    async loadData() {
        // 等待登录完成
        if (app.loginReady) await app.loginReady;

        const userInfo = app.globalData.userInfo;
        const familyInfo = app.globalData.familyInfo;

        if (userInfo) {
            const createdAt = userInfo.createdAt ? new Date(userInfo.createdAt) : new Date();
            const joinDays = Math.max(1, Math.ceil((Date.now() - createdAt.getTime()) / (1000 * 60 * 60 * 24)));

            // 转换头像 URL 避免电脑端加载失败
            if (userInfo.avatarUrl) {
                userInfo.avatarUrl = util.convertCloudToHttp(userInfo.avatarUrl);
            }

            this.setData({
                userInfo,
                hasUserInfo: !!(userInfo.nickName),
                familyName: familyInfo ? familyInfo.name : '未加入家庭',
                joinDays,
                loading: false,
            });

            // 获取总记录数
            if (familyInfo) {
                const db = app.globalData.db;
                db.collection('transactions').where({
                    familyId: familyInfo._id,
                }).count().then(res => {
                    this.setData({ totalRecords: res.total });
                }).catch(() => { });
            }
        } else {
            this.setData({
                loading: false,
                hasUserInfo: false,
            });
        }

        // 检查管理员权限
        this.checkAdminPermission();
    },

    async checkAdminPermission() {
        try {
            const res = await wx.cloud.callFunction({
                name: 'adminOps',
                data: { action: 'checkAdmin' },
            });
            if (res.result && res.result.success && res.result.isAdmin) {
                this.setData({ isAdmin: true });
            }
        } catch (e) {
            // 忽略错误，默认非管理员
        }
    },

    // ========== 编辑资料 ==========

    // 打开编辑弹窗
    openEditModal() {
        const userInfo = app.globalData.userInfo || {};
        this.setData({
            showEditModal: true,
            editNickName: userInfo.nickName || '',
            editAvatarUrl: userInfo.avatarUrl || '',
        });
    },

    // 关闭编辑弹窗
    closeEditModal() {
        this.setData({ showEditModal: false });
    },

    // 阻止冒泡关闭
    preventClose() { },

    // 选择头像（微信 open-type="chooseAvatar" 回调）
    onChooseAvatar(e) {
        const avatarUrl = e.detail.avatarUrl;
        if (avatarUrl) {
            this.setData({ editAvatarUrl: avatarUrl });
        }
    },

    // 昵称输入（微信 type="nickname" 输入框）
    onNickNameInput(e) {
        this.setData({ editNickName: e.detail.value });
    },

    // 昵称确认（blur 时获取微信昵称审核后的值）
    onNickNameBlur(e) {
        this.setData({ editNickName: e.detail.value });
    },

    // 保存资料
    async saveProfile() {
        const { editNickName, editAvatarUrl } = this.data;

        if (!editNickName.trim()) {
            return util.showToast('请输入昵称');
        }

        util.showLoading('保存中...');

        try {
            let finalAvatarUrl = editAvatarUrl;

            // 如果头像是临时文件路径（本地选择的），上传到云存储
            if (finalAvatarUrl && finalAvatarUrl.startsWith('http://tmp/') ||
                (finalAvatarUrl && finalAvatarUrl.startsWith('wxfile://'))) {
                try {
                    const uploadRes = await wx.cloud.uploadFile({
                        cloudPath: `avatars/${app.globalData.openid}_${Date.now()}.jpg`,
                        filePath: finalAvatarUrl,
                    });
                    finalAvatarUrl = uploadRes.fileID;
                } catch (uploadErr) {
                    console.error('头像上传失败:', uploadErr);
                    // 上传失败继续使用旧头像
                    finalAvatarUrl = (app.globalData.userInfo || {}).avatarUrl || '';
                }
            }

            // 调用云函数更新资料
            await wx.cloud.callFunction({
                name: 'login',
                data: {
                    action: 'updateProfile',
                    data: {
                        nickName: editNickName.trim(),
                        avatarUrl: finalAvatarUrl,
                    },
                },
            });

            // 更新本地全局数据
            if (app.globalData.userInfo) {
                app.globalData.userInfo.nickName = editNickName.trim();
                app.globalData.userInfo.avatarUrl = finalAvatarUrl;
            }

            util.hideLoading();
            util.showSuccess('保存成功');
            this.setData({ showEditModal: false });
            this.loadData();
        } catch (err) {
            console.error('保存资料失败:', err);
            util.hideLoading();
            util.showError('保存失败');
        }
    },

    // ========== 其他操作 ==========

    // 关于
    showAbout() {
        wx.navigateTo({
            url: '/pages/about/about'
        });
    },

    // 管理后台
    goAdmin() {
        wx.navigateTo({
            url: '/pages/admin/admin'
        });
    },

    // 意见反馈
    feedback() {
        wx.showModal({
            title: '意见反馈',
            content: '如有问题或建议，请通过微信联系开发者。',
            showCancel: false,
            confirmText: '好的',
            confirmColor: '#FF6B6B',
        });
    },
});
