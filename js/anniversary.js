/**
 * Gia Phả 2 Bên Nội – Ngoại
 * anniversary.js — Tính ngày giỗ theo Dương lịch, đếm ngược, gom 12 tháng & lọc Nội/Ngoại
 */
(function (global) {
  'use strict';

  const GP = (global.GiaPha = global.GiaPha || {});

  function isLeapYear(year) {
    return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
  }

  function stripTime(d) {
    const dt = d instanceof Date ? d : new Date();
    return new Date(dt.getFullYear(), dt.getMonth(), dt.getDate());
  }

  /**
   * Trả về ngày giỗ Dương lịch hợp lệ trong năm chỉ định (xử lý 29/02 vào năm không nhuận -> 28/02)
   */
  function getSolarDateInYear(month, day, year) {
    if (month === 2 && day === 29 && !isLeapYear(year)) {
      return { date: new Date(year, 1, 28), isLeapFallback: true };
    }
    const maxDay = new Date(year, month, 0).getDate();
    const safeDay = Math.min(Math.max(1, day), maxDay);
    return { date: new Date(year, month - 1, safeDay), isLeapFallback: false };
  }

  /**
   * Tính thông tin ngày giỗ dương lịch gần nhất cho 1 thành viên
   */
  function getNextSolarAnniversary(member, todayInput) {
    if (!member || !member.isDeceased) return null;
    const dd = member.deathDate || {};
    const bd = member.birthDate || {};
    const ageAtDeath = bd.year && dd.year && dd.year >= bd.year ? dd.year - bd.year : null;

    if (!dd.month || !dd.day) {
      return {
        member,
        hasExactDate: false,
        nextDate: null,
        daysUntil: null,
        anniversaryNumber: null,
        ageAtDeath,
        isLeapFallback: false
      };
    }

    const today = stripTime(todayInput);
    const thisYear = today.getFullYear();
    let candidate = getSolarDateInYear(dd.month, dd.day, thisYear);
    if (candidate.date.getTime() < today.getTime()) {
      candidate = getSolarDateInYear(dd.month, dd.day, thisYear + 1);
    }

    const msPerDay = 86400000;
    const daysUntil = Math.round((candidate.date.getTime() - today.getTime()) / msPerDay);
    const anniversaryNumber = dd.year ? candidate.date.getFullYear() - dd.year : null;

    return {
      member,
      hasExactDate: true,
      month: dd.month,
      day: dd.day,
      nextDate: candidate.date,
      daysUntil,
      anniversaryNumber: anniversaryNumber && anniversaryNumber > 0 ? anniversaryNumber : null,
      ageAtDeath,
      isLeapFallback: candidate.isLeapFallback
    };
  }

  function matchesLineage(member, filter) {
    if (!filter || filter === 'all' || filter === 'both') return true;
    if (filter === 'paternal') return member.lineage === 'paternal' || member.lineage === 'both';
    if (filter === 'maternal') return member.lineage === 'maternal' || member.lineage === 'both';
    return member.lineage === filter;
  }

  function getUpcomingAnniversaries(members, withinDays, lineageFilter, todayInput) {
    const limit = typeof withinDays === 'number' ? withinDays : 90;
    const list = [];
    for (let i = 0; i < members.length; i++) {
      const m = members[i];
      if (!m.isDeceased || !matchesLineage(m, lineageFilter)) continue;
      const info = getNextSolarAnniversary(m, todayInput);
      if (info && info.hasExactDate && info.daysUntil <= limit) {
        list.push(info);
      }
    }
    list.sort((a, b) => a.daysUntil - b.daysUntil || a.member.fullName.localeCompare(b.member.fullName, 'vi'));
    return list;
  }

  function getMonthlyAnniversaries(members, lineageFilter, todayInput) {
    const months = {};
    for (let m = 1; m <= 12; m++) months[m] = [];
    const unknown = [];

    for (let i = 0; i < members.length; i++) {
      const mem = members[i];
      if (!mem.isDeceased || !matchesLineage(mem, lineageFilter)) continue;
      const info = getNextSolarAnniversary(mem, todayInput);
      if (!info) continue;
      if (info.hasExactDate) {
        months[info.month].push(info);
      } else {
        unknown.push(info);
      }
    }

    for (let m = 1; m <= 12; m++) {
      months[m].sort((a, b) => a.day - b.day || a.member.fullName.localeCompare(b.member.fullName, 'vi'));
    }
    unknown.sort((a, b) => (a.member.deathDate.year || 9999) - (b.member.deathDate.year || 9999));

    return { months, unknown };
  }

  function formatDaysUntil(days) {
    if (days === 0) return 'Hôm nay';
    if (days === 1) return 'Ngày mai';
    return 'Còn ' + days + ' ngày';
  }

  GP.anniversary = {
    isLeapYear,
    getSolarDateInYear,
    getNextSolarAnniversary,
    getUpcomingAnniversaries,
    getMonthlyAnniversaries,
    formatDaysUntil,
    matchesLineage
  };
})(window);
