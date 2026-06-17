Component({
    data: {
        selected: 0,
        list: [
            {
                pagePath: '/pages/home/home',
                text: '首页',
                iconType: 'home',
            },
            {
                pagePath: '/pages/statistics/statistics',
                text: '统计',
                iconType: 'chart',
            },
            {
                pagePath: '/pages/family/family',
                text: '家庭',
                iconType: 'family',
            },
            {
                pagePath: '/pages/profile/profile',
                text: '我的',
                iconType: 'profile',
            },
        ],
    },

    attached() { },

    methods: {
        switchTab(e) {
            const data = e.currentTarget.dataset;
            const url = data.path;
            wx.switchTab({ url });
        },

        goAddRecord() {
            wx.navigateTo({
                url: '/pages/addRecord/addRecord',
            });
        },
    },
});
