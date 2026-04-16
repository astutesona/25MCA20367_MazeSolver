/**
 * analytics_ui.js
 * Chart.js integration and performance tracking for the DAA comparison panel.
 */

class AnalyticsUI {
  constructor(chartCanvasId) {
    this.history = []; // [{algo, nodes, pathLen, time}]
    this._chart = null;
    this._ctx = document.getElementById(chartCanvasId).getContext('2d');
    this._build();
  }

  _build() {
    this._chart = new Chart(this._ctx, {
      type: 'bar',
      data: {
        labels: [],
        datasets: [
          {
            label: 'Nodes Explored',
            data: [],
            backgroundColor: 'rgba(124,58,237,0.7)',
            borderColor: '#7C3AED',
            borderWidth: 1,
            borderRadius: 4,
          },
          {
            label: 'Path Length',
            data: [],
            backgroundColor: 'rgba(255,122,0,0.7)',
            borderColor: '#FF7A00',
            borderWidth: 1,
            borderRadius: 4,
          }
        ]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: {
            labels: { color: '#666', font: { size: 9, family: 'Poppins' }, boxWidth: 10 }
          }
        },
        scales: {
          x: {
            ticks: { color: '#666', font: { size: 9, family: 'Inter' } },
            grid: { color: 'rgba(0,0,0,0.06)' }
          },
          y: {
            ticks: { color: '#666', font: { size: 9, family: 'Inter' } },
            grid: { color: 'rgba(0,0,0,0.06)' }
          }
        }
      }
    });
  }

  /** Record a completed solve */
  record(algo, nodes, pathLen, timeMs) {
    // Keep max 6 entries, remove oldest with same algo
    this.history = this.history.filter(h => h.algo !== algo);
    this.history.push({ algo, nodes, pathLen, time: timeMs });
    if (this.history.length > 6) this.history.shift();
    this._refresh();
  }

  _refresh() {
    this._chart.data.labels = this.history.map(h => Algorithms.label(h.algo));
    this._chart.data.datasets[0].data = this.history.map(h => h.nodes);
    this._chart.data.datasets[1].data = this.history.map(h => h.pathLen);
    this._chart.update('none');
  }

  reset() {
    this.history = [];
    this._refresh();
  }
}
