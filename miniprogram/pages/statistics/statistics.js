const util = require('../../utils/util');
const dbHelper = require('../../utils/db');
const categories = require('../../utils/categories');

const app = getApp();

Page({
    data: {
        currentYear: 0,
        currentMonth: 0,
        monthLabel: '',

        // 汇总
        totalIncome: '0.00',
        totalExpense: '0.00',
        balance: '0.00',

        // 分类排行
        categoryRanking: [],
        maxCategoryAmount: 0,

        // 成员统计
        memberStats: [],

        // 每日数据 (柱状图)
        dailyData: [],
        maxDailyAmount: 0,

        // 当前视图
        viewType: 'expense',

        // 账本筛选
        ledgers: [],
        selectedLedgerId: '',

        loading: true,
    },

    onLoad() {
        const now = new Date();
        this.setData({
            currentYear: now.getFullYear(),
            currentMonth: now.getMonth() + 1,
            monthLabel: `${now.getFullYear()}年${now.getMonth() + 1}月`,
        });
    },

    onShow() {
        if (typeof this.getTabBar === 'function' && this.getTabBar()) {
            this.getTabBar().setData({ selected: 1 });
        }
        this.loadData();
    },

    async loadData() {
        if (app.loginReady) await app.loginReady;

        const familyInfo = app.globalData.familyInfo;
        if (!familyInfo) {
            this.setData({ loading: false });
            return;
        }

        this.setData({
            loading: true,
            ledgers: app.globalData.ledgers || [],
        });

        const { currentYear, currentMonth, viewType } = this.data;
        const familyId = familyInfo._id;
        const { start, end } = util.getMonthRange(currentYear, currentMonth);

        try {
            const filter = {
                familyId: familyId,
                date: dbHelper._.gte(start).and(dbHelper._.lte(end)),
            };
            if (this.data.selectedLedgerId) {
                filter.ledgerId = this.data.selectedLedgerId;
            }

            const data = await dbHelper.getAll('transactions', filter, { field: 'date', order: 'desc' });
            let totalIncome = 0;
            let totalExpense = 0;

            data.forEach(item => {
                if (item.type === 'income') totalIncome += item.amount;
                else totalExpense += item.amount;
            });

            this.setData({
                totalIncome: util.formatAmount(totalIncome),
                totalExpense: util.formatAmount(totalExpense),
                balance: util.formatAmount(totalIncome - totalExpense),
            });

            // 分类统计
            this.calcCategoryRanking(data, viewType);
            // 每日统计
            this.calcDailyData(data, viewType, currentYear, currentMonth);
            // 成员统计
            this.calcMemberStats(data, viewType);

            this.setData({ loading: false });
        } catch (err) {
            console.error('加载统计数据失败:', err);
            this.setData({ loading: false });
        }
    },

    calcCategoryRanking(data, type) {
        const filtered = data.filter(d => d.type === type);
        const map = {};
        filtered.forEach(item => {
            const key = item.categoryId;
            if (!map[key]) {
                map[key] = {
                    categoryId: key,
                    categoryName: item.categoryName,
                    categoryIcon: item.categoryIcon,
                    total: 0,
                    count: 0,
                };
            }
            map[key].total += item.amount;
            map[key].count++;
        });

        const ranking = Object.values(map).sort((a, b) => b.total - a.total);
        const maxAmount = ranking.length > 0 ? ranking[0].total : 0;

        // 添加百分比和格式化金额
        const totalAmount = ranking.reduce((sum, r) => sum + r.total, 0);
        ranking.forEach(r => {
            r.displayAmount = util.formatAmount(r.total);
            r.percentage = totalAmount > 0 ? Math.round((r.total / totalAmount) * 100) : 0;
            r.barWidth = maxAmount > 0 ? Math.round((r.total / maxAmount) * 100) : 0;
        });

        this.setData({
            categoryRanking: ranking,
            maxCategoryAmount: maxAmount,
        });
    },

    calcDailyData(data, type, year, month) {
        const daysInMonth = new Date(year, month, 0).getDate();
        const filtered = data.filter(d => d.type === type);
        const dailyMap = {};

        filtered.forEach(item => {
            const d = new Date(item.date);
            const day = d.getDate();
            dailyMap[day] = (dailyMap[day] || 0) + item.amount;
        });

        const dailyData = [];
        let maxDaily = 0;
        for (let i = 1; i <= daysInMonth; i++) {
            const val = dailyMap[i] || 0;
            if (val > maxDaily) maxDaily = val;
            dailyData.push({ day: i, amount: val });
        }

        dailyData.forEach(d => {
            d.barHeight = maxDaily > 0 ? Math.max(Math.round((d.amount / maxDaily) * 100), d.amount > 0 ? 5 : 0) : 0;
        });

        this.setData({
            dailyData: dailyData,
            maxDailyAmount: maxDaily,
        });
    },

    calcMemberStats(data, type) {
        const filtered = data.filter(d => d.type === type);
        const map = {};

        filtered.forEach(item => {
            const key = item._openid;
            if (!map[key]) {
                map[key] = {
                    openid: key,
                    name: item.creatorName || '未知',
                    avatar: item.creatorAvatar || '',
                    total: 0,
                    count: 0,
                };
            }
            map[key].total += item.amount;
            map[key].count++;
        });

        const stats = Object.values(map).sort((a, b) => b.total - a.total);
        const totalAll = stats.reduce((sum, s) => sum + s.total, 0);
        stats.forEach(s => {
            s.displayAmount = util.formatAmount(s.total);
            s.percentage = totalAll > 0 ? Math.round((s.total / totalAll) * 100) : 0;
        });

        this.setData({ memberStats: stats });
    },

    // 切换收入/支出视图
    switchViewType(e) {
        const viewType = e.currentTarget.dataset.type;
        this.setData({ viewType });
        this.loadData();
    },

    // 切换账本筛选
    onLedgerFilter(e) {
        const ledgerId = e.currentTarget.dataset.id || '';
        this.setData({ selectedLedgerId: ledgerId });
        this.loadData();
    },

    prevMonth() {
        let { currentYear, currentMonth } = this.data;
        currentMonth--;
        if (currentMonth < 1) { currentMonth = 12; currentYear--; }
        this.setData({
            currentYear, currentMonth,
            monthLabel: `${currentYear}年${currentMonth}月`,
        });
        this.loadData();
    },

    nextMonth() {
        let { currentYear, currentMonth } = this.data;
        currentMonth++;
        if (currentMonth > 12) { currentMonth = 1; currentYear++; }
        this.setData({
            currentYear, currentMonth,
            monthLabel: `${currentYear}年${currentMonth}月`,
        });
        this.loadData();
    },
});
