const categories = require('../../utils/categories');

Component({
    properties: {
        type: {
            type: String,
            value: 'expense', // expense | income
        },
        selected: {
            type: String,
            value: '',
        },
    },

    data: {
        categories: [],
    },

    observers: {
        'type': function (type) {
            this.setData({
                categories: categories.getCategoriesByType(type),
            });
        },
    },

    lifetimes: {
        attached() {
            this.setData({
                categories: categories.getCategoriesByType(this.properties.type),
            });
        },
    },

    methods: {
        onSelect(e) {
            const id = e.currentTarget.dataset.id;
            const category = this.data.categories.find(c => c.id === id);
            this.setData({ selected: id });
            this.triggerEvent('select', { category });
        },
    },
});
