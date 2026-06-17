const util = require('../../utils/util');

Component({
    properties: {
        item: {
            type: Object,
            value: {},
        },
        showCreator: {
            type: Boolean,
            value: true,
        },
    },

    data: {
        displayAmount: '',
        displayDate: '',
    },

    observers: {
        'item': function (item) {
            if (!item || !item._id) return;
            this.setData({
                displayAmount: util.formatAmountWithSign(item.amount, item.type),
                displayDate: util.friendlyDate(item.date),
            });
        },
    },

    methods: {
        onTap() {
            this.triggerEvent('tap', { item: this.properties.item });
        },

        onDelete() {
            this.triggerEvent('delete', { item: this.properties.item });
        },
    },
});
