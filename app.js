document.addEventListener('DOMContentLoaded', () => {
    // --- ELEMENTOS DEL DOM ---
    const manualDataInput = document.getElementById('manualDataInput');
    const processManualDataBtn = document.getElementById('processManualData');
    const generateRandomDataBtn = document.getElementById('generateRandomData');
    const clearAllBtn = document.getElementById('clearAllBtn');
    const randomDataCountInput = document.getElementById('randomDataCount');
    const resultsCard = document.getElementById('resultsCard');
    const statsTableBody = document.getElementById('statsTableBody');
    const frequencyTableBody = document.getElementById('frequencyTableBody');
    const chartsSection = document.getElementById('chartsSection');
    const themeToggle = document.getElementById('themeToggle');
    const themeLabel = document.getElementById('themeLabel');

    // Calculadoras Probabilidad
    const calcProbBtn = document.getElementById('calcProbBtn');
    const randomProbBtn = document.getElementById('randomProbBtn');
    const calcSetsBtn = document.getElementById('calcSetsBtn');
    const randomSetsBtn = document.getElementById('randomSetsBtn');
    const calcBasicProbBtn = document.getElementById('calcBasicProbBtn');
    const randomBasicBtn = document.getElementById('randomBasicBtn');
    const calcTreeBtn = document.getElementById('calcTreeBtn');
    const randomTreeBtn = document.getElementById('randomTreeBtn');

    let chartInstances = {};

    // --- LÓGICA DE TEMA ---

    function setTheme(isDark) {
        if (isDark) {
            document.documentElement.setAttribute('data-theme', 'dark');
            themeLabel.innerText = 'Modo Oscuro';
            themeToggle.checked = true;
        } else {
            document.documentElement.removeAttribute('data-theme');
            themeLabel.innerText = 'Modo Claro';
            themeToggle.checked = false;
        }
        localStorage.setItem('theme', isDark ? 'dark' : 'light');
        if (Object.keys(chartInstances).length > 0) processData();
    }

    themeToggle.addEventListener('change', () => setTheme(themeToggle.checked));
    const savedTheme = localStorage.getItem('theme') || 'dark';
    setTheme(savedTheme === 'dark');

    // --- LÓGICA DE ESTADÍSTICA ---

    const round = (num) => Math.round((num + Number.EPSILON) * 10000) / 10000;
    const calculateMean = (data) => round(data.reduce((a, b) => a + b, 0) / data.length);
    const calculateMedian = (data) => {
        const sorted = [...data].sort((a, b) => a - b);
        const mid = Math.floor(sorted.length / 2);
        return sorted.length % 2 !== 0 ? sorted[mid] : round((sorted[mid - 1] + sorted[mid]) / 2);
    };
    const calculateMode = (data) => {
        const frequency = {};
        data.forEach(num => frequency[num] = (frequency[num] || 0) + 1);
        let modes = [];
        let maxFreq = 0;
        for (const num in frequency) {
            if (frequency[num] > maxFreq) {
                modes = [Number(num)];
                maxFreq = frequency[num];
            } else if (frequency[num] === maxFreq) {
                modes.push(Number(num));
            }
        }
        if (modes.length === Object.keys(frequency).length) return 'Amodal';
        return modes.join(', ');
    };

    function buildFrequencyTable(data) {
        const n = data.length;
        const min = Math.min(...data);
        const max = Math.max(...data);
        const range = max - min;
        // Si hay solo 1 dato o todos son iguales, k=1
        const k = range === 0 ? 1 : Math.round(1 + 3.322 * Math.log10(n));
        const amplitude = range === 0 ? 1 : Math.ceil(range / k) || 1;

        let intervals = [];
        let lowerBound = min;
        for (let i = 0; i < k; i++) {
            const upperBound = lowerBound + amplitude;
            intervals.push({ label: `[${lowerBound}, ${upperBound})`, lower: lowerBound, upper: upperBound, fi: 0 });
            lowerBound = upperBound;
        }
        intervals[intervals.length - 1].upper = Math.max(intervals[intervals.length - 1].upper, max + 1);

        data.forEach(num => {
            for (const interval of intervals) {
                if (num >= interval.lower && num < interval.upper) {
                    interval.fi++;
                    break;
                }
            }
        });
        
        let Fi = 0;
        return intervals.map(interval => {
            Fi += interval.fi;
            return { ...interval, fr: round(interval.fi / n), Fi, Fr: round(Fi / n) };
        });
    }

    // --- LÓGICA DE GRÁFICAS ---

    function getChartColors() {
        const isDark = document.documentElement.getAttribute('data-theme') === 'dark';
        return {
            primary: isDark ? '#bc13fe' : '#6a0dad',
            secondary: isDark ? '#00d4ff' : '#000080',
            text: isDark ? '#e0e0e0' : '#1a1a2e',
            grid: isDark ? 'rgba(255,255,255,0.1)' : 'rgba(0,0,0,0.1)'
        };
    }

    function destroyCharts() {
        Object.values(chartInstances).forEach(chart => chart.destroy());
        chartInstances = {};
    }

    function renderCharts(table) {
        destroyCharts();
        chartsSection.classList.remove('d-none');
        const colors = getChartColors();
        const labels = table.map(r => r.label);
        const fiData = table.map(r => r.fi);
        const frData = table.map(r => r.fr);
        const FiData = table.map(r => r.Fi);

        const commonOptions = {
            responsive: true,
            plugins: { legend: { labels: { color: colors.text } } },
            scales: {
                x: { ticks: { color: colors.text }, grid: { color: colors.grid } },
                y: { ticks: { color: colors.text }, grid: { color: colors.grid }, beginAtZero: true }
            }
        };

        chartInstances.histogram = new Chart(document.getElementById('histogramChart'), {
            type: 'bar',
            data: { labels, datasets: [{ label: 'Histograma (fi)', data: fiData, backgroundColor: colors.secondary + '66', borderColor: colors.secondary, borderWidth: 1, barPercentage: 1, categoryPercentage: 1 }] },
            options: commonOptions
        });

        chartInstances.polygon = new Chart(document.getElementById('polygonChart'), {
            type: 'line',
            data: { labels, datasets: [{ label: 'Polígono (fi)', data: fiData, borderColor: colors.primary, backgroundColor: 'transparent', tension: 0.4, borderWidth: 3, pointBackgroundColor: colors.primary }] },
            options: commonOptions
        });

        chartInstances.ogive = new Chart(document.getElementById('ogiveChart'), {
            type: 'line',
            data: { labels, datasets: [{ label: 'Ojiva (Fi)', data: FiData, borderColor: colors.secondary, backgroundColor: colors.secondary + '33', fill: true, tension: 0.1 }] },
            options: commonOptions
        });

        const sortedPareto = [...table].sort((a, b) => b.fi - a.fi);
        let acc = 0;
        const nTotal = fiData.reduce((a, b) => a + b, 0);
        const paretoAcc = sortedPareto.map(r => { acc += r.fi; return round((acc / nTotal) * 100); });

        chartInstances.pareto = new Chart(document.getElementById('paretoChart'), {
            type: 'bar',
            data: { labels: sortedPareto.map(r => r.label), datasets: [{ label: '% Acumulado', data: paretoAcc, type: 'line', borderColor: colors.primary, yAxisID: 'y1' }, { label: 'Frecuencia', data: sortedPareto.map(r => r.fi), backgroundColor: colors.secondary + '88' }] },
            options: { ...commonOptions, scales: { ...commonOptions.scales, y1: { position: 'right', max: 100, min: 0, ticks: { color: colors.text }, grid: { drawOnChartArea: false } } } }
        });

        chartInstances.relative = new Chart(document.getElementById('relativeChart'), {
            type: 'doughnut',
            data: { labels, datasets: [{ data: frData, backgroundColor: ['#bc13fe', '#00d4ff', '#ffea00', '#ff0055', '#00ff4c', '#7a00ff'], borderWidth: 0 }] },
            options: { responsive: true, plugins: { legend: { position: 'bottom', labels: { color: colors.text } } } }
        });
    }

    // --- LÓGICA DE PROBABILIDAD (SECCIÓN B) ---

    const factorial = (n) => (n <= 0 ? 1 : n * factorial(n - 1));
    const nPr = (n, r) => (n < r ? 0 : factorial(n) / factorial(n - r));
    const nCr = (n, r) => (n < r ? 0 : factorial(n) / (factorial(r) * factorial(n - r)));

    function calculateProbabilities() {
        const n = parseInt(document.getElementById('inputN').value);
        const r = parseInt(document.getElementById('inputR').value);
        if (isNaN(n) || isNaN(r)) return;
        
        document.getElementById('probResults').innerHTML = `
            ${n}! = ${factorial(n)}<br>
            P(${n},${r}) = ${nPr(n, r)}<br>
            C(${n},${r}) = ${nCr(n, r)}
        `;
    }

    function operateSets() {
        const aInput = document.getElementById('setA').value;
        const bInput = document.getElementById('setB').value;
        if (!aInput || !bInput) return;
        const a = aInput.split(',').map(s => s.trim());
        const b = bInput.split(',').map(s => s.trim());
        const setA = new Set(a);
        const setB = new Set(b);
        const union = new Set([...setA, ...setB]);
        const intersection = new Set([...setA].filter(x => setB.has(x)));
        const diffAB = new Set([...setA].filter(x => !setB.has(x)));
        document.getElementById('setsResults').innerHTML = `
            A ∪ B: {${[...union].join(', ')}}<br>
            A ∩ B: {${[...intersection].join(', ')}}<br>
            A - B: {${[...diffAB].join(', ')}}
        `;
    }

    function calculateBasicProb() {
        const fav = parseFloat(document.getElementById('favEvents').value);
        const total = parseFloat(document.getElementById('totalEvents').value);
        if (isNaN(fav) || isNaN(total) || total === 0) return;
        const prob = round(fav / total);
        document.getElementById('basicProbResult').innerText = `P(E) = ${prob} (${round(prob * 100)}%)`;
    }

    function generateTree() {
        const s1Name = document.getElementById('step1Name').value.trim() || "Paso 1";
        const s1Options = document.getElementById('step1Options').value.split(',').map(s => s.trim()).filter(s => s);
        const s2Name = document.getElementById('step2Name').value.trim() || "Paso 2";
        const s2Options = document.getElementById('step2Options').value.split(',').map(s => s.trim()).filter(s => s);
        const s3Name = document.getElementById('step3Name').value.trim() || "Paso 3";
        const s3OptionsRaw = document.getElementById('step3Options').value.trim();
        const s3Options = s3OptionsRaw ? s3OptionsRaw.split(',').map(s => s.trim()).filter(s => s) : [];

        if (s1Options.length === 0 || s2Options.length === 0) {
            document.getElementById('treeDiagram').textContent = "Ingresa al menos 2 pasos con opciones.";
            return;
        }

        const steps = [{ name: s1Name, count: s1Options.length, options: s1Options }, { name: s2Name, count: s2Options.length, options: s2Options }];
        if (s3Options.length > 0) steps.push({ name: s3Name, count: s3Options.length, options: s3Options });

        let total = steps.reduce((acc, curr) => acc * curr.count, 1);
        let result = `1) Identifica los pasos del proceso:\n`;
        result += steps.map((s, i) => `   - Paso ${i+1}: ${s.name}`).join('\n') + `\n\n`;

        result += `2) Cuenta opciones en cada paso:\n`;
        result += steps.map((s, i) => `   - ${s.name}: ${s.count} opciones`).join('\n') + `\n\n`;

        result += `3) Multiplica:\n`;
        result += `   Total = ${steps.map(s => s.count).join(' x ')} = ${total}\n\n`;

        result += `4) Diagrama de árbol:\nInicio\n`;
        s1Options.forEach((opt1, i1) => {
            const isLast1 = i1 === s1Options.length - 1;
            result += `${isLast1 ? '└──' : '├──'} ${opt1}\n`;
            
            s2Options.forEach((opt2, i2) => {
                const isLast2 = i2 === s2Options.length - 1;
                const prefix1 = isLast1 ? '    ' : '│   ';
                result += `${prefix1}${isLast2 ? '└──' : '├──'} ${opt2}\n`;
                
                if (steps.length === 3) {
                    s3Options.forEach((opt3, i3) => {
                        const isLast3 = i3 === s3Options.length - 1;
                        const prefix2 = isLast2 ? '    ' : '│   ';
                        result += `${prefix1}${prefix2}${isLast3 ? '└──' : '├──'} ${opt3}\n`;
                    });
                }
            });
        });

        document.getElementById('treeDiagram').textContent = result;
    }

    // --- FUNCIONES DE LLENADO ALEATORIO ---

    randomProbBtn.addEventListener('click', () => {
        const n = Math.floor(Math.random() * 10) + 1;
        const r = Math.floor(Math.random() * n) + 1;
        document.getElementById('inputN').value = n;
        document.getElementById('inputR').value = r;
        calculateProbabilities();
    });

    randomSetsBtn.addEventListener('click', () => {
        const genSet = () => Array.from({ length: 5 }, () => Math.floor(Math.random() * 10)).join(', ');
        document.getElementById('setA').value = genSet();
        document.getElementById('setB').value = genSet();
        operateSets();
    });

    randomBasicBtn.addEventListener('click', () => {
        const total = Math.floor(Math.random() * 50) + 1;
        const fav = Math.floor(Math.random() * total);
        document.getElementById('favEvents').value = fav;
        document.getElementById('totalEvents').value = total;
        calculateBasicProb();
    });

    randomTreeBtn.addEventListener('click', () => {
        document.getElementById('step1Name').value = "Camiseta";
        document.getElementById('step1Options').value = "Roja, Azul, Verde";
        document.getElementById('step2Name').value = "Pantalón";
        document.getElementById('step2Options').value = "Jeans, Short";
        document.getElementById('step3Name').value = "Zapato";
        document.getElementById('step3Options').value = "Tenis, Botas";
        generateTree();
    });

    // --- EVENT LISTENERS ---
    calcProbBtn.addEventListener('click', calculateProbabilities);
    calcSetsBtn.addEventListener('click', operateSets);
    calcBasicProbBtn.addEventListener('click', calculateBasicProb);
    calcTreeBtn.addEventListener('click', generateTree);

    // --- PROCESAMIENTO GENERAL ---

    function processData() {
        const rawText = manualDataInput.value.trim();
        if (!rawText) return;

        const parts = rawText.split(/[\s,]+/);
        const validNumbers = [];
        
        for(let part of parts) {
            if (part === "") continue;
            const num = Number(part);
            if (isNaN(num)) {
                alert("Por favor, ingresa solo números válidos separados por comas.");
                return;
            }
            validNumbers.push(num);
        }

        if (validNumbers.length === 0) return;
        
        validNumbers.sort((a, b) => a - b);

        const stats = {
            Media: calculateMean(validNumbers),
            Mediana: calculateMedian(validNumbers),
            Moda: calculateMode(validNumbers),
            Mínimo: Math.min(...validNumbers),
            Máximo: Math.max(...validNumbers),
            Rango: Math.max(...validNumbers) - Math.min(...validNumbers)
        };
        statsTableBody.innerHTML = Object.entries(stats).map(([k, v]) => `
            <tr>
                <td class="fw-bold text-secondary-theme">${k}</td>
                <td class="text-end fw-bold" style="color: var(--accent-primary)">${v}</td>
            </tr>
        `).join('');

        const table = buildFrequencyTable(validNumbers);
        frequencyTableBody.innerHTML = table.map(row => `<tr><td>${row.label}</td><td>${row.fi}</td><td>${row.fr}</td><td>${row.Fi}</td><td>${row.Fr}</td></tr>`).join('');
        resultsCard.classList.remove('d-none');
        renderCharts(table);
    }

    processManualDataBtn.addEventListener('click', processData);
    
    generateRandomDataBtn.addEventListener('click', () => {
        const count = parseInt(randomDataCountInput.value) || 20;
        manualDataInput.value = Array.from({ length: count }, () => Math.floor(Math.random() * 100) + 1).join(', ');
        processData();
    });

    clearAllBtn.addEventListener('click', () => {
        manualDataInput.value = "";
        resultsCard.classList.add('d-none');
        chartsSection.classList.add('d-none');
        statsTableBody.innerHTML = "";
        frequencyTableBody.innerHTML = "";
        destroyCharts();
    });
});
