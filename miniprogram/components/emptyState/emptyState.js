Component({
    properties: {
        message: {
            type: String,
            value: '暂无数据',
        },
        subMessage: {
            type: String,
            value: '',
        },
        actionText: {
            type: String,
            value: '',
        },
        icon: {
            type: String,
            value: '📝',
        },
    },

    methods: {
        onAction() {
            this.triggerEvent('action');
        },
    },
});
