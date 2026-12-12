/**
 * APB SALES · Graficos en vivo para el Dashboard (Chart.js 4.4.2 local de PrimeFaces)
 * ===================================================================================
 * Lee datos reales renderizados de forma segura en atributos data-* desde los beans
 * JSF (sin cambios en Java) y genera 4 graficos claros y accesibles con soporte
 * dinamico de Modo Claro y Modo Oscuro.
 */
(function () {
    'use strict';

    var chartInstances = [];

    function formatCLP(value) {
        var num = Math.round(Number(value) || 0);
        return '$' + num.toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.');
    }

    function escapeHtml(str) {
        return String(str || '')
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;');
    }

    function getThemePalette() {
        var isDark = document.documentElement.getAttribute('data-theme') === 'dark';
        return {
            isDark: isDark,
            textPrimary: isDark ? '#f8fafc' : '#0f172a',
            textSecondary: isDark ? '#cbd5e1' : '#334155',
            gridColor: isDark ? 'rgba(148, 163, 184, 0.16)' : 'rgba(15, 23, 42, 0.08)',
            tooltipBg: isDark ? '#0f172a' : '#0f172a',
            tooltipBorder: isDark ? '#38bdf8' : '#0284c7',
            borderSurface: isDark ? '#131d32' : '#ffffff',
            barBlue: isDark ? '#38bdf8' : '#0284c7',
            barBlueSoft: isDark ? 'rgba(56, 189, 248, 0.78)' : 'rgba(2, 132, 199, 0.84)',
            emerald: isDark ? '#34d399' : '#059669',
            indigo: isDark ? '#818cf8' : '#4f46e5',
            amber: isDark ? '#fbbf24' : '#d97706',
            rose: isDark ? '#fb7185' : '#e11d48',
            violet: isDark ? '#a78bfa' : '#7c3aed',
            teal: isDark ? '#2dd4bf' : '#0d9488'
        };
    }

    function readDataset() {
        var root = document.getElementById('apbDashboardData');
        if (!root) {
            return null;
        }

        var salesNodes = root.querySelectorAll('.apb-data-sale');
        var sales = [];
        for (var i = 0; i < salesNodes.length; i++) {
            var s = salesNodes[i];
            var keyNode = s.querySelector('.d-key');
            var lblNode = s.querySelector('.d-lbl');
            var dateKey = keyNode ? keyNode.textContent.trim() : (s.getAttribute('data-date') || '');
            var dateLabel = lblNode ? lblNode.textContent.trim() : (s.getAttribute('data-label') || '');
            sales.push({
                dateKey: dateKey,
                dateLabel: dateLabel,
                total: Number(s.getAttribute('data-total')) || 0,
                method: (s.getAttribute('data-method') || 'EFECTIVO').toUpperCase(),
                status: (s.getAttribute('data-status') || 'COMPLETADA').toUpperCase()
            });
        }

        var prodNodes = root.querySelectorAll('.apb-data-product');
        var products = [];
        for (var j = 0; j < prodNodes.length; j++) {
            var p = prodNodes[j];
            products.push({
                name: p.getAttribute('data-name') || 'Producto',
                category: p.getAttribute('data-category') || 'General',
                stock: Number(p.getAttribute('data-stock')) || 0,
                minStock: Number(p.getAttribute('data-min')) || 0
            });
        }

        return { sales: sales, products: products };
    }

    function destroyCharts() {
        for (var i = 0; i < chartInstances.length; i++) {
            try {
                chartInstances[i].destroy();
            } catch (e) {
                // Ignorar
            }
        }
        chartInstances = [];
    }

    function showEmptyState(containerId, message) {
        var el = document.getElementById(containerId);
        if (!el) {
            return;
        }
        el.innerHTML =
            '<div class="apb-chart-empty">' +
            '<i class="pi pi-chart-bar" aria-hidden="true"></i>' +
            '<span>' + escapeHtml(message) + '</span>' +
            '</div>';
    }

    function renderSalesByDayChart(sales, pal) {
        var canvas = document.getElementById('apbChartSalesDay');
        var footEl = document.getElementById('apbChartSalesDayFoot');
        if (!canvas) {
            return;
        }

        var completed = sales.filter(function (item) {
            return item.status === 'COMPLETADA' && item.dateKey;
        });

        if (completed.length === 0) {
            showEmptyState('apbChartSalesDayWrap', 'Aún no hay ventas completadas para graficar por día.');
            if (footEl) {
                footEl.innerHTML = '<span>Registra ventas en Cajero para ver la evolución diaria.</span>';
            }
            return;
        }

        var byDay = {};
        var totalPeriod = 0;
        for (var i = 0; i < completed.length; i++) {
            var sale = completed[i];
            if (!byDay[sale.dateKey]) {
                byDay[sale.dateKey] = { label: sale.dateLabel || sale.dateKey, total: 0, count: 0 };
            }
            byDay[sale.dateKey].total += sale.total;
            byDay[sale.dateKey].count += 1;
            totalPeriod += sale.total;
        }

        var sortedKeys = Object.keys(byDay).sort();
        if (sortedKeys.length > 7) {
            sortedKeys = sortedKeys.slice(sortedKeys.length - 7);
        }

        var labels = [];
        var values = [];
        var counts = [];
        var shownTotal = 0;
        var shownCount = 0;
        for (var k = 0; k < sortedKeys.length; k++) {
            var d = byDay[sortedKeys[k]];
            labels.push(d.label);
            values.push(d.total);
            counts.push(d.count);
            shownTotal += d.total;
            shownCount += d.count;
        }

        var avgTicket = shownCount > 0 ? Math.round(shownTotal / shownCount) : 0;
        if (footEl) {
            footEl.innerHTML =
                '<span>Total del período mostrado: <strong>' + formatCLP(shownTotal) + '</strong> (' + shownCount + ' ventas)</span>' +
                '<span>Promedio por venta: <strong>' + formatCLP(avgTicket) + '</strong></span>';
        }

        var chart = new window.Chart(canvas.getContext('2d'), {
            type: 'bar',
            data: {
                labels: labels,
                datasets: [{
                    label: 'Ventas (CLP)',
                    data: values,
                    backgroundColor: pal.barBlueSoft,
                    hoverBackgroundColor: pal.barBlue,
                    borderRadius: 10,
                    borderSkipped: false,
                    maxBarThickness: 54
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    legend: { display: false },
                    tooltip: {
                        backgroundColor: pal.tooltipBg,
                        borderColor: pal.tooltipBorder,
                        borderWidth: 1,
                        padding: 12,
                        titleFont: { size: 14, weight: 'bold' },
                        bodyFont: { size: 14 },
                        callbacks: {
                            label: function (ctx) {
                                var idx = ctx.dataIndex;
                                return ' ' + formatCLP(ctx.parsed.y) + ' (' + counts[idx] + ' boletas)';
                            }
                        }
                    }
                },
                scales: {
                    x: {
                        grid: { display: false },
                        ticks: {
                            color: pal.textSecondary,
                            font: { size: 13, weight: '600' }
                        }
                    },
                    y: {
                        beginAtZero: true,
                        grid: { color: pal.gridColor },
                        ticks: {
                            color: pal.textSecondary,
                            font: { size: 12, weight: '600' },
                            callback: function (val) {
                                return formatCLP(val);
                            }
                        }
                    }
                }
            }
        });
        chartInstances.push(chart);
    }

    function renderPaymentMethodsChart(sales, pal) {
        var canvas = document.getElementById('apbChartPayment');
        var legendEl = document.getElementById('apbChartPaymentLegend');
        var footEl = document.getElementById('apbChartPaymentFoot');
        if (!canvas) {
            return;
        }

        var completed = sales.filter(function (item) {
            return item.status === 'COMPLETADA';
        });

        if (completed.length === 0) {
            showEmptyState('apbChartPaymentWrap', 'Sin ventas completadas para distribuir por medio de pago.');
            if (legendEl) { legendEl.innerHTML = ''; }
            return;
        }

        var buckets = {
            EFECTIVO: { label: 'Efectivo', total: 0, count: 0, color: pal.emerald },
            DEBITO: { label: 'Débito', total: 0, count: 0, color: pal.barBlue },
            CREDITO: { label: 'Crédito', total: 0, count: 0, color: pal.violet },
            TRANSFERENCIA: { label: 'Transferencia', total: 0, count: 0, color: pal.amber }
        };

        var grandTotal = 0;
        for (var i = 0; i < completed.length; i++) {
            var m = completed[i].method;
            if (!buckets[m]) {
                buckets[m] = { label: m, total: 0, count: 0, color: pal.teal };
            }
            buckets[m].total += completed[i].total;
            buckets[m].count += 1;
            grandTotal += completed[i].total;
        }

        var activeKeys = Object.keys(buckets).filter(function (k) {
            return buckets[k].total > 0;
        });

        var labels = [];
        var data = [];
        var colors = [];
        var legendHtml = '';

        for (var j = 0; j < activeKeys.length; j++) {
            var item = buckets[activeKeys[j]];
            var pct = grandTotal > 0 ? Math.round((item.total * 100) / grandTotal) : 0;
            labels.push(item.label);
            data.push(item.total);
            colors.push(item.color);

            legendHtml +=
                '<div class="apb-chart-legend-row">' +
                '  <span class="apb-chart-legend-left">' +
                '    <span class="apb-chart-dot" style="background:' + item.color + ';"></span>' +
                '    <span>' + escapeHtml(item.label) + '</span>' +
                '  </span>' +
                '  <span class="apb-chart-legend-val">' +
                '    ' + formatCLP(item.total) +
                '    <span class="apb-chart-legend-pct">' + pct + '% · ' + item.count + ' vta(s)</span>' +
                '  </span>' +
                '</div>';
        }

        if (legendEl) {
            legendEl.innerHTML = legendHtml;
        }
        if (footEl) {
            footEl.innerHTML =
                '<span>Total analizado: <strong>' + formatCLP(grandTotal) + '</strong></span>' +
                '<span>Basado en las últimas <strong>' + completed.length + '</strong> ventas completadas</span>';
        }

        var chart = new window.Chart(canvas.getContext('2d'), {
            type: 'doughnut',
            data: {
                labels: labels,
                datasets: [{
                    data: data,
                    backgroundColor: colors,
                    borderColor: pal.borderSurface,
                    borderWidth: 3,
                    hoverOffset: 6
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                cutout: '62%',
                plugins: {
                    legend: { display: false },
                    tooltip: {
                        backgroundColor: pal.tooltipBg,
                        borderColor: pal.tooltipBorder,
                        borderWidth: 1,
                        padding: 12,
                        titleFont: { size: 14, weight: 'bold' },
                        bodyFont: { size: 14 },
                        callbacks: {
                            label: function (ctx) {
                                var pct = grandTotal > 0 ? Math.round((ctx.parsed * 100) / grandTotal) : 0;
                                return ' ' + formatCLP(ctx.parsed) + ' (' + pct + '%)';
                            }
                        }
                    }
                }
            }
        });
        chartInstances.push(chart);
    }

    function renderInventoryHealthChart(products, pal) {
        var canvas = document.getElementById('apbChartStockHealth');
        var legendEl = document.getElementById('apbChartStockHealthLegend');
        var footEl = document.getElementById('apbChartStockHealthFoot');
        if (!canvas) {
            return;
        }

        if (products.length === 0) {
            showEmptyState('apbChartStockHealthWrap', 'Aún no hay productos activos registrados en el catálogo.');
            if (legendEl) { legendEl.innerHTML = ''; }
            return;
        }

        var healthy = 0;
        var low = 0;
        var empty = 0;
        var totalUnits = 0;

        for (var i = 0; i < products.length; i++) {
            var p = products[i];
            totalUnits += p.stock;
            if (p.stock <= 0) {
                empty++;
            } else if (p.stock <= p.minStock) {
                low++;
            } else {
                healthy++;
            }
        }

        var total = products.length;
        var rows = [
            { label: 'Stock saludable', count: healthy, color: pal.emerald },
            { label: 'Stock bajo (reponer)', count: low, color: pal.amber },
            { label: 'Agotados (0 u.)', count: empty, color: pal.rose }
        ];

        var legendHtml = '';
        for (var j = 0; j < rows.length; j++) {
            var r = rows[j];
            var pct = total > 0 ? Math.round((r.count * 100) / total) : 0;
            legendHtml +=
                '<div class="apb-chart-legend-row">' +
                '  <span class="apb-chart-legend-left">' +
                '    <span class="apb-chart-dot" style="background:' + r.color + ';"></span>' +
                '    <span>' + r.label + '</span>' +
                '  </span>' +
                '  <span class="apb-chart-legend-val">' +
                '    ' + r.count + ' prod.' +
                '    <span class="apb-chart-legend-pct">' + pct + '% del catálogo</span>' +
                '  </span>' +
                '</div>';
        }
        if (legendEl) {
            legendEl.innerHTML = legendHtml;
        }
        if (footEl) {
            footEl.innerHTML =
                '<span>Productos activos: <strong>' + total + '</strong></span>' +
                '<span>Unidades totales en bodega: <strong>' + totalUnits.toLocaleString('es-CL') + ' u.</strong></span>';
        }

        var chart = new window.Chart(canvas.getContext('2d'), {
            type: 'doughnut',
            data: {
                labels: ['Stock saludable', 'Stock bajo', 'Agotados'],
                datasets: [{
                    data: [healthy, low, empty],
                    backgroundColor: [pal.emerald, pal.amber, pal.rose],
                    borderColor: pal.borderSurface,
                    borderWidth: 3,
                    hoverOffset: 6
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                cutout: '62%',
                plugins: {
                    legend: { display: false },
                    tooltip: {
                        backgroundColor: pal.tooltipBg,
                        borderColor: pal.tooltipBorder,
                        borderWidth: 1,
                        padding: 12,
                        titleFont: { size: 14, weight: 'bold' },
                        bodyFont: { size: 14 },
                        callbacks: {
                            label: function (ctx) {
                                var pct = total > 0 ? Math.round((ctx.parsed * 100) / total) : 0;
                                return ' ' + ctx.parsed + ' productos (' + pct + '%)';
                            }
                        }
                    }
                }
            }
        });
        chartInstances.push(chart);
    }

    function renderStockByCategoryChart(products, pal) {
        var canvas = document.getElementById('apbChartCategories');
        var footEl = document.getElementById('apbChartCategoriesFoot');
        if (!canvas) {
            return;
        }

        if (products.length === 0) {
            showEmptyState('apbChartCategoriesWrap', 'Sin categorías con inventario para mostrar.');
            return;
        }

        var byCat = {};
        for (var i = 0; i < products.length; i++) {
            var cat = products[i].category || 'General';
            if (!byCat[cat]) {
                byCat[cat] = { units: 0, items: 0 };
            }
            byCat[cat].units += products[i].stock;
            byCat[cat].items += 1;
        }

        var sorted = Object.keys(byCat).map(function (name) {
            return { name: name, units: byCat[name].units, items: byCat[name].items };
        }).sort(function (a, b) {
            return b.units - a.units;
        });

        var top = sorted.slice(0, 6);
        var labels = top.map(function (x) { return x.name; });
        var units = top.map(function (x) { return x.units; });
        var items = top.map(function (x) { return x.items; });
        var barColors = [pal.barBlue, pal.emerald, pal.indigo, pal.teal, pal.amber, pal.violet];

        if (footEl) {
            footEl.innerHTML =
                '<span>Categorías activas: <strong>' + sorted.length + '</strong></span>' +
                '<span>Mostrando las <strong>' + top.length + '</strong> con mayor volumen en unidades</span>';
        }

        var chart = new window.Chart(canvas.getContext('2d'), {
            type: 'bar',
            data: {
                labels: labels,
                datasets: [{
                    label: 'Unidades en stock',
                    data: units,
                    backgroundColor: labels.map(function (_, idx) { return barColors[idx % barColors.length]; }),
                    borderRadius: 8,
                    borderSkipped: false,
                    maxBarThickness: 32
                }]
            },
            options: {
                indexAxis: 'y',
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    legend: { display: false },
                    tooltip: {
                        backgroundColor: pal.tooltipBg,
                        borderColor: pal.tooltipBorder,
                        borderWidth: 1,
                        padding: 12,
                        titleFont: { size: 14, weight: 'bold' },
                        bodyFont: { size: 14 },
                        callbacks: {
                            label: function (ctx) {
                                var idx = ctx.dataIndex;
                                return ' ' + ctx.parsed.x.toLocaleString('es-CL') + ' u. (' + items[idx] + ' prod.)';
                            }
                        }
                    }
                },
                scales: {
                    x: {
                        beginAtZero: true,
                        grid: { color: pal.gridColor },
                        ticks: {
                            color: pal.textSecondary,
                            font: { size: 12, weight: '600' }
                        }
                    },
                    y: {
                        grid: { display: false },
                        ticks: {
                            color: pal.textPrimary,
                            font: { size: 13, weight: '600' }
                        }
                    }
                }
            }
        });
        chartInstances.push(chart);
    }

    function renderAllCharts() {
        if (typeof window.Chart === 'undefined') {
            return;
        }
        var data = readDataset();
        if (!data) {
            return;
        }
        destroyCharts();
        var pal = getThemePalette();
        renderSalesByDayChart(data.sales, pal);
        renderPaymentMethodsChart(data.sales, pal);
        renderInventoryHealthChart(data.products, pal);
        renderStockByCategoryChart(data.products, pal);
    }

    window.addEventListener('apb:themechange', function () {
        renderAllCharts();
    });

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', renderAllCharts);
    } else {
        renderAllCharts();
    }
})();
