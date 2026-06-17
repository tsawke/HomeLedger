const util = require('../../utils/util');

const app = getApp();

Page({
    data: {
        // 权限
        isAdmin: false,
        checking: true,

        // 数据
        users: [],
        families: [],
        ledgers: [],
        summary: { totalUsers: 0, totalFamilies: 0, totalLedgers: 0 },

        // Tab 切换
        activeTab: 'users',

        loading: false,
    },

    async onLoad() {
        await this.checkAdmin();
    },

    onPullDownRefresh() {
        this.loadData().then(() => {
            wx.stopPullDownRefresh();
        });
    },

    // 检查管理员权限
    async checkAdmin() {
        try {
            const res = await wx.cloud.callFunction({
                name: 'adminOps',
                data: { action: 'checkAdmin' },
            });

            if (res.result && res.result.success && res.result.isAdmin) {
                this.setData({ isAdmin: true, checking: false });
                await this.loadData();
            } else {
                this.setData({ isAdmin: false, checking: false });
            }
        } catch (err) {
            console.error('权限检查失败:', err);
            this.setData({ isAdmin: false, checking: false });
        }
    },

    // 加载管理数据
    async loadData() {
        this.setData({ loading: true });
        try {
            const res = await wx.cloud.callFunction({
                name: 'adminOps',
                data: { action: 'getOverview' },
            });

            if (res.result && res.result.success) {
                const { users, families, ledgers, summary } = res.result.data;

                // 格式化日期和头像
                users.forEach(u => {
                    u.displayDate = u.createdAt ? util.formatDate(u.createdAt, 'YYYY-MM-DD') : '未知';
                    u.avatarUrl = util.convertCloudToHttp(u.avatarUrl);
                });
                families.forEach(f => {
                    f.displayDate = f.createdAt ? util.formatDate(f.createdAt, 'YYYY-MM-DD') : '未知';
                    if (f.members) {
                        f.members.forEach(m => {
                            m.avatarUrl = util.convertCloudToHttp(m.avatarUrl);
                        });
                    }
                });
                ledgers.forEach(l => {
                    l.displayDate = l.createdAt ? util.formatDate(l.createdAt, 'YYYY-MM-DD') : '未知';
                });

                this.setData({ users, families, ledgers, summary, loading: false });
            } else {
                util.showError(res.result?.message || '加载失败');
                this.setData({ loading: false });
            }
        } catch (err) {
            console.error('加载管理数据失败:', err);
            util.showError('加载失败');
            this.setData({ loading: false });
        }
    },

    // Tab 切换
    switchTab(e) {
        const tab = e.currentTarget.dataset.tab;
        this.setData({ activeTab: tab });
    },
});
