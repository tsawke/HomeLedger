// app.js - 和家账 HomeLedger
App({
  onLaunch: function () {
    if (!wx.cloud) {
      console.error('请使用 2.2.3 或以上的基础库以使用云能力');
      return;
    }

    wx.cloud.init({
      env: require('./envList').envList[0].envId,
      traceUser: true,
    });

    this.globalData = {
      env: require('./envList').envList[0].envId,
      db: wx.cloud.database(),
      userInfo: null,
      familyInfo: null,
      ledgers: [],           // 家庭的所有账本
      currentLedgerId: '',   // 当前选中的账本ID（空=全部）
      openid: '',
    };

    // 自动登录 - 存为 Promise 供页面 await
    this.loginReady = this.autoLogin();
  },

  autoLogin: function () {
    const db = this.globalData.db;

    return new Promise((resolve) => {
      wx.cloud.callFunction({
        name: 'login',
        data: {},
        success: async (res) => {
          const openid = res.result.openid;
          this.globalData.openid = openid;

          try {
            const userRes = await db.collection('users').where({
              _openid: openid
            }).get();

            if (userRes.data.length > 0) {
              const user = userRes.data[0];
              this.globalData.userInfo = user;
              this.globalData.currentLedgerId = user.currentLedgerId || '';

              if (user.familyId) {
                await this.loadFamilyInfo(user.familyId);
                await this.loadLedgers(user.familyId);
              }
            }
          } catch (err) {
            console.error('加载用户信息失败', err);
          }
          resolve();
        },
        fail: (err) => {
          console.error('登录失败', err);
          resolve();
        }
      });
    });
  },

  loadFamilyInfo: function (familyId) {
    const db = this.globalData.db;
    return db.collection('families').doc(familyId).get().then(res => {
      this.globalData.familyInfo = res.data;
    }).catch(err => {
      console.error('加载家庭信息失败', err);
    });
  },

  loadLedgers: function (familyId) {
    const db = this.globalData.db;
    return db.collection('ledgers').where({
      familyId: familyId,
    }).orderBy('createdAt', 'asc').get().then(res => {
      this.globalData.ledgers = res.data;
    }).catch(err => {
      console.error('加载账本列表失败', err);
      this.globalData.ledgers = [];
    });
  },
});
