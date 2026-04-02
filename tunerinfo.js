const cheerio = require('cheerio');
const axios = require('axios');

async function getTunerInfo(url) {
    let baseUrl;
    try {
        baseUrl = new URL(url);
    } catch (err) {
        console.error('Invalid URL:', err.message);
        return { tunerName: '', tunerDesc: '', antNames: ['Default'], activeAnt: 0 };
    }
    const staticUrl = new URL('static_data', baseUrl).toString();

    let tunerName = '';
    let tunerDesc = '';
    let activeAnt;
    let antNames = [];

    try {
        const res = await axios.get(staticUrl);
        const data = res.data || {};
        tunerName = data.tunerName || '';
        tunerDesc = data.tunerDesc || '';
        const antObj = data.ant || {};
        activeAnt =
            data.antSel !== undefined
                ? Number(data.antSel)
                : data.activeAnt !== undefined
                ? Number(data.activeAnt)
                : antObj.active !== undefined
                ? Number(antObj.active)
                : undefined;
    } catch (err) {
        // ignore errors fetching static data
    }

    try {
        const response = await axios.get(url);
        const html = response.data;
        const $ = cheerio.load(html);

        if (!tunerName) {
            tunerName = $('meta[property="og:title"]').attr('content')
                .replace('FM-DX WebServer ', '');
        }
        if (!tunerDesc) {
            tunerDesc = $('meta[property="og:description"]').attr('content')
                .replace('Server description: ', '')
                .trim();
        }

        if (antNames.length === 0) {
            const list = $('#data-ant ul.options li, #data-ant li');
            list.each((_, el) => {
                const name = $(el).text().trim();
                if (name) antNames.push(name);
            });
            if (antNames.length === 0) {
                if ($('#data-ant-container').length || $('#data-ant').length) {
                    antNames.push('Default');
                }
            }
        }

        if (activeAnt === undefined) {
            const placeholder = $('#data-ant input').attr('placeholder') || '';
            const match = placeholder.match(/Ant\s*([A-Z])/i);
            if (match) {
                activeAnt = match[1].charCodeAt(0) - 'A'.charCodeAt(0);
            } else if (antNames.length > 0) {
                activeAnt = 0;
            }
        }
    } catch (error) {
        console.error('tunerinfo error:', error.message);
        return { tunerName: '', tunerDesc: '', antNames: ['Default'], activeAnt: 0 };
    }

    if (antNames.length === 0) {
        antNames.push('Default');
    }
    if (activeAnt === undefined) activeAnt = 0;

    return { tunerName, tunerDesc, antNames, activeAnt };
}

async function getPingTime(url) {
    let pingUrl;
    try {
        pingUrl = new URL(url);
    } catch (err) {
        throw new Error('Invalid URL: ' + err.message);
    }
    if (!pingUrl.pathname.endsWith('/')) {
        pingUrl.pathname += '/';
    }
    pingUrl.pathname += 'ping';
    const startTime = Date.now();

    const headers = {};

    try {
        await axios.get(pingUrl.toString(), { headers });
    } catch (error) {
        throw new Error('Failed to fetch ping: ' + error.message);
    }
    const endTime = Date.now();
    const pingTime = endTime - startTime;
    return pingTime;
}

module.exports = { getTunerInfo, getPingTime };
