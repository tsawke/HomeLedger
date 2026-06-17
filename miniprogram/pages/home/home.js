const util = require('../../utils/util');
const dbHelper = require('../../utils/db');

const app = getApp();

Page({
    data: {
        // 用户信息
        userInfo: null,
        familyInfo: null,
        hasFamilyData: false,

        // 月份数据
        currentYear: 0,
        currentMonth: 0,
        monthLabel: '',

        // 统计
        totalIncome: '0.00',
        totalExpense: '0.00',
        balance: '0.00',

        // 交易列表
        transactions: [],
        groupedTransactions: [],
        loading: true,
        refreshing: false,

        // 状态栏高度
        statusBarHeight: 0,

        // 动画
        headerAnimated: false,

        // 账本筛选
        ledgers: [],
        selectedLedgerId: '', // 空 = 全部
    },

    watcher: null,

    onLoad() {
        const systemInfo = wx.getWindowInfo();
        const now = new Date();
        this.setData({
            statusBarHeight: systemInfo.statusBarHeight || 44,
            currentYear: now.getFullYear(),
            currentMonth: now.getMonth() + 1,
            monthLabel: `${now.getFullYear()}年${now.getMonth() + 1}月`,
        });
    },

    onShow() {
        // 更新tabBar选中状态
        if (typeof this.getTabBar === 'function' && this.getTabBar()) {
            this.getTabBar().setData({ selected: 0 });
        }
        this.loadData();
    },

    onHide() {
        this.closeWatcher();
    },

    onUnload() {
        this.closeWatcher();
    },

    // 下拉刷新
    onPullDownRefresh() {
        this.setData({ refreshing: true });
        this.loadData().then(() => {
            wx.stopPullDownRefresh();
            this.setData({ refreshing: false });
        });
    },

    async loadData() {
        // 等待登录完成
        if (app.loginReady) await app.loginReady;

        const userInfo = app.globalData.userInfo;
        const familyInfo = app.globalData.familyInfo;

        this.setData({
            userInfo,
            familyInfo,
            hasFamilyData: !!familyInfo,
            ledgers: app.globalData.ledgers || [],
            selectedLedgerId: app.globalData.currentLedgerId || '',
        });

        if (!familyInfo) {
            this.setData({ loading: false, transactions: [], groupedTransactions: [] });
            return;
        }

        // 加载当月数据
        await this.loadMonthData();
        // 开启实时监听
        this.startWatcher();
    },

    async loadMonthData() {
        const { currentYear, currentMonth } = this.data;
        const familyId = app.globalData.familyInfo?._id;
        if (!familyId) return;

        try {
            // 月度汇总
            const summary = await dbHelper.getMonthSummary(familyId, currentYear, currentMonth);
            this.setData({
                totalIncome: util.formatAmount(summary.totalIncome),
                totalExpense: util.formatAmount(summary.totalExpense),
                balance: util.formatAmount(summary.balance),
            });

            // 交易列表
            const { start, end } = util.getMonthRange(currentYear, currentMonth);
            const filter = {
                familyId: familyId,
                date: dbHelper._.gte(start).and(dbHelper._.lte(end)),
            };
            // 账本筛选
            if (this.data.selectedLedgerId) {
                filter.ledgerId = this.data.selectedLedgerId;
            }
            const transactions = await dbHelper.getAll(
                'transactions',
                filter,
                { field: 'date', order: 'desc' }
            );

            const grouped = this.groupByDate(transactions);
            this.setData({
                transactions,
                groupedTransactions: grouped,
                loading: false,
                headerAnimated: true,
            });
        } catch (err) {
            console.error('加载数据失败:', err);
            this.setData({ loading: false });
        }
    },

    // 按日期分组
    groupByDate(transactions) {
        const groups = {};
        transactions.forEach(item => {
            const dateKey = util.formatDate(item.date, 'YYYY-MM-DD');
            if (!groups[dateKey]) {
                groups[dateKey] = {
                    date: dateKey,
                    label: util.friendlyDate(item.date),
                    items: [],
                    dayTotal: 0,
                };
            }
            groups[dateKey].items.push(item);
            groups[dateKey].dayTotal += (item.type === 'expense' ? -item.amount : item.amount);
        });

        return Object.values(groups).sort((a, b) => b.date.localeCompare(a.date));
    },

    // 实时监听交易变化
    startWatcher() {
        this.closeWatcher();

        const familyId = app.globalData.familyInfo?._id;
        if (!familyId) return;

        const { start, end } = util.getMonthRange(this.data.currentYear, this.data.currentMonth);

        this.watcher = dbHelper.watchCollection(
            'transactions',
            {
                familyId: familyId,
                date: dbHelper._.gte(start).and(dbHelper._.lte(end)),
            },
            (snapshot) => {
                if (snapshot.type === 'init') return;
                // 数据变化，重新加载
                this.loadMonthData();
            }
        );
    },

    closeWatcher() {
        if (this.watcher) {
            this.watcher.close();
            this.watcher = null;
        }
    },

    // 切换月份
    prevMonth() {
        let { currentYear, currentMonth } = this.data;
        currentMonth--;
        if (currentMonth < 1) {
            currentMonth = 12;
            currentYear--;
        }
        this.setData({
            currentYear,
            currentMonth,
            monthLabel: `${currentYear}年${currentMonth}月`,
            headerAnimated: false,
        });
        this.loadMonthData();
        this.startWatcher();
    },

    nextMonth() {
        let { currentYear, currentMonth } = this.data;
        currentMonth++;
        if (currentMonth > 12) {
            currentMonth = 1;
            currentYear++;
        }
        this.setData({
            currentYear,
            currentMonth,
            monthLabel: `${currentYear}年${currentMonth}月`,
            headerAnimated: false,
        });
        this.loadMonthData();
        this.startWatcher();
    },

    // 点击交易项
    onTransactionTap(e) {
        const item = e.detail.item;
        wx.navigateTo({
            url: `/pages/recordDetail/recordDetail?id=${item._id}`,
        });
    },

    // 切换账本筛选
    onLedgerFilter(e) {
        const ledgerId = e.currentTarget.dataset.id || '';
        this.setData({ selectedLedgerId: ledgerId });
        app.globalData.currentLedgerId = ledgerId;
        this.loadMonthData();
        this.startWatcher();
    },

    // 去记账
    goAddRecord() {
        wx.navigateTo({ url: '/pages/addRecord/addRecord' });
    },

    // 去创建/加入家庭
    goFamily() {
        wx.switchTab({ url: '/pages/family/family' });
    },
});
