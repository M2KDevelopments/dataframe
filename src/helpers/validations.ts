import keywords from '../assets/keywords.json';
const numbers_set = new Set<string>(["0", "1", "2", "3", "4", "5", "6", "7", "8", "9"]);
const alphanumeric_set = new Set<string>(["_", "'", '"', "a", "b", "c", "d", "e", "f", "g", "h", "i", "j", "k", "l", "m", "n", "o", "p", "q", "r", "s", "t", "u", "v", "w", "x", "y", "z", "A", "B", "C", "D", "E", "F", "G", "H", "I", "J", "K", "L", "M", "N", "O", "P", "Q", "R", "S", "T", "U", "V", "W", "X", "Y", "Z"]);


export function isNameValid(name: string) {
    // Entity has no name
    if (name.length == 0) {
        return false;
    }

    // Alphanumeric names for table/models
    if (numbers_set.has(name[0]) || !alphanumeric_set.has(name[0])) {
        return false;
    }

    for (let i in name.split("")) {
        if (!(alphanumeric_set.has(name[i]) || numbers_set.has(name[i]))) {
            return false;
        }
    }

    return true;
}

export function isNameWithoutKeyword(name: string) {
    return !keywords.includes(name.toLowerCase())
}