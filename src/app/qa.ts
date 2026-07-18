let str = "banana";

for (let i = 0; i < str.length; i++) {
    let ch = str[i];
    let count = 0;

    for (let j = 0; j < str.length; j++) {
        if (ch == str[j]) {
            count++;
        }
    }
    console.log("char", ch, "=>", count,);
}