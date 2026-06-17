const util = require('../../utils/util');
const categories = require('../../utils/categories');

const app = getApp();

Page({
    data: {
        record: null,
        displayAmount: '',
        displayDate: '',
        isCreator: false,
        isOwner: false,
        loading: true,
    },

    recordId: '',

    onLoad(options) {
        this.recordId = options.id;
        this.loadRecord();
    },

    onShow() {
        // 从编辑页返回时刷新数据
        if (this.recordId) {
            this.loadRecord();
        }
    },

    async loadRecord() {
        if (!this.recordId) return;
        try {
            const db = app.globalData.db;
            const res = await db.collection('transactions').doc(this.recordId).get();
            const record = res.data;

            const openid = app.globalData.openid;
            const familyInfo = app.globalData.familyInfo;

            this.setData({
                record,
                displayAmount: util.formatAmountWithSign(record.amount, record.type),
                displayDate: util.formatDate(record.date, 'YYYY年MM月DD日'),
                isCreator: record._openid === openid,
                isOwner: familyInfo && familyInfo.ownerId === openid,
                loading: false,
            });
        } catch (err) {
            console.error('加载记录失败:', err);
            util.showError('加载失败');
            this.setData({ loading: false });
        }
    },

    // 编辑记录
    editRecord() {
        wx.navigateTo({
            url: `/pages/addRecord/addRecord?editId=${this.recordId}`,
        });
    },

    async deleteRecord() {
        wx.showModal({
            title: '删除确认',
            content: '确定要删除这条记录吗？',
            confirmColor: '#FF6B6B',
            success: async (res) => {
                if (res.confirm) {
                    util.showLoading('删除中...');
                    try {
                        await wx.cloud.callFunction({
                            name: 'ledgerOps',
                            data: {
                                action: 'delete',
                                data: { id: this.recordId },
                            },
                        });
                        util.hideLoading();
                        util.showSuccess('已删除');
                        setTimeout(() => wx.navigateBack(), 1000);
                    } catch (err) {
                        util.hideLoading();
                        util.showError('删除失败');
                    }
                }
            },
        });
    },
});
