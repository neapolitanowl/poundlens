// ONS CPI (D7BT), twelve monthly indices per financial year, scaled by 10.
export const cpiSums=Object.freeze({"2003-04": 9092, "2004-05": 9223, "2005-06": 9417, "2006-07": 9660, "2007-08": 9872, "2008-09": 10242, "2009-10": 10473, "2010-11": 10840, "2011-12": 11307, "2012-13": 11604, "2013-14": 11873, "2014-15": 11998, "2015-16": 12011, "2016-17": 12143, "2017-18": 12486, "2018-19": 12768, "2019-20": 12989, "2020-21": 13071, "2021-22": 13590, "2022-23": 14953, "2023-24": 15801, "2024-25": 16174, "2025-26": 16731});
export const baseYear="2025-26";
export function realAmount(amount,year){return Number.isSafeInteger(amount)&&Object.hasOwn(cpiSums,year)?Math.round(amount*cpiSums[baseYear]/cpiSums[year]):null}
