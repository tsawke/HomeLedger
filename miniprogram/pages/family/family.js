const util = require('../../utils/util');

const app = getApp();

Page({
    data: {
        familyInfo: null,
        members: [],
        hasFamilyData: false,
        loading: true,

        // 创建/加入模式
        mode: '', // '' | 'create' | 'join'
        familyName: '',
        inviteCodeInput: '',

        // 邀请码展示
        showInviteCode: false,
        inviteCode: '',

        // 账本管理
        ledgers: [],
        showLedgerForm: false,
        newLedgerName: '',
        renamingLedgerId: '',
        renamingName: '',
    },

    onLoad() { },

    onShow() {
        if (typeof this.getTabBar === 'function' && this.getTabBar()) {
            this.getTabBar().setData({ selected: 2 });
        }
        this.loadData();
    },

    async loadData() {
        if (app.loginReady) await app.loginReady;

        const familyInfo = app.globalData.familyInfo;
        if (familyInfo) {
            const members = (familyInfo.members || []).map(m => ({
                ...m,
                avatarUrl: util.convertCloudToHttp(m.avatarUrl)
            }));
            this.setData({
                familyInfo,
                members,
                hasFamilyData: true,
                inviteCode: familyInfo.inviteCode || '',
                ledgers: app.globalData.ledgers || [],
                loading: false,
            });
        } else {
            this.setData({
                hasFamilyData: false,
                loading: false,
            });
        }
    },

    // ========== 家庭操作 ==========
    showCreate() { this.setData({ mode: 'create' }); },
    showJoin() { this.setData({ mode: 'join' }); },
    cancelMode() { this.setData({ mode: '', familyName: '', inviteCodeInput: '' }); },

    onFamilyNameInput(e) { this.setData({ familyName: e.detail.value }); },
    onInviteCodeInput(e) { this.setData({ inviteCodeInput: e.detail.value.toUpperCase() }); },

    async createFamily() {
        const { familyName } = this.data;
        if (!familyName.trim()) return util.showToast('请输入家庭名称');

        util.showLoading('创建中...');
        try {
            const res = await wx.cloud.callFunction({
                name: 'familyManage',
                data: { action: 'create', data: { name: familyName.trim() } },
            });

            if (res.result.success) {
                util.hideLoading();
                util.showSuccess('创建成功');

                app.globalData.familyInfo = res.result.family;
                if (app.globalData.userInfo) {
                    app.globalData.userInfo.familyId = res.result.family._id;
                }
                // 重新加载账本列表
                await app.loadLedgers(res.result.family._id);

                this.setData({ mode: '' });
                this.loadData();
            } else {
                util.hideLoading();
                util.showError(res.result.message || '创建失败');
            }
        } catch (err) {
            console.error('创建家庭失败:', err);
            util.hideLoading();
            util.showError('创建失败');
        }
    },

    async joinFamily() {
        const { inviteCodeInput } = this.data;
        if (inviteCodeInput.length !== 6) return util.showToast('请输入6位邀请码');

        util.showLoading('加入中...');
        try {
            const res = await wx.cloud.callFunction({
                name: 'familyManage',
                data: { action: 'join', data: { inviteCode: inviteCodeInput } },
            });

            if (res.result.success) {
                util.hideLoading();
                util.showSuccess('加入成功');

                app.globalData.familyInfo = res.result.family;
                if (app.globalData.userInfo) {
                    app.globalData.userInfo.familyId = res.result.family._id;
                }
                await app.loadLedgers(res.result.family._id);

                this.setData({ mode: '' });
                this.loadData();
            } else {
                util.hideLoading();
                util.showError(res.result.message || '加入失败');
            }
        } catch (err) {
            console.error('加入家庭失败:', err);
            util.hideLoading();
            util.showError('加入失败');
        }
    },

    toggleInviteCode() {
        this.setData({ showInviteCode: !this.data.showInviteCode });
    },

    copyInviteCode() {
        wx.setClipboardData({
            data: this.data.inviteCode,
            success: () => util.showSuccess('已复制'),
        });
    },

    leaveFamily() {
        wx.showModal({
            title: '提示',
            content: '确定要退出家庭吗？退出后将无法查看共享账本。',
            confirmColor: '#FF6B6B',
            success: async (res) => {
                if (res.confirm) {
                    util.showLoading('退出中...');
                    try {
                        await wx.cloud.callFunction({
                            name: 'familyManage',
                            data: { action: 'leave' },
                        });
                        util.hideLoading();
                        util.showSuccess('已退出');

                        app.globalData.familyInfo = null;
                        app.globalData.ledgers = [];
                        if (app.globalData.userInfo) {
                            app.globalData.userInfo.familyId = null;
                        }
                        this.loadData();
                    } catch (err) {
                        util.hideLoading();
                        util.showError('退出失败');
                    }
                }
            },
        });
    },

    // ========== 账本管理 ==========

    showAddLedger() {
        this.setData({ showLedgerForm: true, newLedgerName: '' });
    },

    hideLedgerForm() {
        this.setData({ showLedgerForm: false, newLedgerName: '' });
    },

    onLedgerNameInput(e) {
        this.setData({ newLedgerName: e.detail.value });
    },

    async addLedger() {
        const { newLedgerName } = this.data;
        if (!newLedgerName.trim()) return util.showToast('请输入账本名称');

        const familyId = app.globalData.familyInfo?._id;
        if (!familyId) return;

        util.showLoading('创建中...');
        try {
            const res = await wx.cloud.callFunction({
                name: 'ledgerOps',
                data: {
                    action: 'createLedger',
                    data: {
                        familyId,
                        name: newLedgerName.trim(),
                        icon: '📒',
                    },
                },
            });

            if (res.result.success) {
                util.hideLoading();
                util.showSuccess('创建成功');
                this.setData({ showLedgerForm: false, newLedgerName: '' });
                await app.loadLedgers(familyId);
                this.setData({ ledgers: app.globalData.ledgers });
            } else {
                util.hideLoading();
                util.showError(res.result.message || '创建失败');
            }
        } catch (err) {
            util.hideLoading();
            util.showError('创建失败');
        }
    },

    renameLedger(e) {
        const ledger = e.currentTarget.dataset.ledger;
        this.setData({
            renamingLedgerId: ledger._id,
            renamingName: ledger.name,
        });
    },

    onRenameInput(e) {
        this.setData({ renamingName: e.detail.value });
    },

    async confirmRename() {
        const { renamingLedgerId, renamingName } = this.data;
        if (!renamingName.trim()) return util.showToast('名称不能为空');

        util.showLoading('保存中...');
        try {
            await wx.cloud.callFunction({
                name: 'ledgerOps',
                data: {
                    action: 'renameLedger',
                    data: { ledgerId: renamingLedgerId, name: renamingName.trim() },
                },
            });
            util.hideLoading();
            util.showSuccess('已修改');
            this.setData({ renamingLedgerId: '' });
            const familyId = app.globalData.familyInfo?._id;
            await app.loadLedgers(familyId);
            this.setData({ ledgers: app.globalData.ledgers });
        } catch (err) {
            util.hideLoading();
            util.showError('修改失败');
        }
    },

    cancelRename() {
        this.setData({ renamingLedgerId: '' });
    },

    deleteLedger(e) {
        const ledger = e.currentTarget.dataset.ledger;
        if (ledger.isDefault) return util.showToast('默认账本不能删除');

        wx.showModal({
            title: '删除账本',
            content: `确定要删除"${ledger.name}"吗？`,
            confirmColor: '#FF6B6B',
            success: async (res) => {
                if (res.confirm) {
                    util.showLoading('删除中...');
                    try {
                        const result = await wx.cloud.callFunction({
                            name: 'ledgerOps',
                            data: { action: 'deleteLedger', data: { ledgerId: ledger._id } },
                        });

                        if (result.result.success) {
                            util.hideLoading();
                            util.showSuccess('已删除');
                            const familyId = app.globalData.familyInfo?._id;
                            await app.loadLedgers(familyId);
                            this.setData({ ledgers: app.globalData.ledgers });
                        } else {
                            util.hideLoading();
                            util.showError(result.result.message || '删除失败');
                        }
                    } catch (err) {
                        util.hideLoading();
                        util.showError('删除失败');
                    }
                }
            },
        });
    },
});
