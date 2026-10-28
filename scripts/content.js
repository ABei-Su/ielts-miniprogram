const fs = require("node:fs"),
  path = require("node:path");
const root = path.join(__dirname, "../miniprogram");
fs.mkdirSync(path.join(root, "data"), { recursive: true });
const groups = {
  教育学习: `academic|学术的|Academic reading requires careful attention.
achievement|成就|Small achievements help students stay motivated.
assessment|评估|Regular assessment identifies learning gaps.
assignment|作业|The assignment is due next Friday.
curriculum|课程体系|The curriculum includes practical projects.
discipline|学科；自律|Daily practice requires discipline.
evaluate|评价|Teachers evaluate each student's progress.
evidence|证据|Support your argument with evidence.
knowledge|知识|Reading helps us build knowledge.
lecture|讲座|The lecture starts at nine.
literacy|读写能力|Digital literacy is increasingly important.
motivation|动力|Clear goals can improve motivation.
research|研究|The research compares two teaching methods.
scholarship|奖学金|She applied for a scholarship.
tutorial|辅导课|The tutorial gives students time to ask questions.
vocabulary|词汇|Review new vocabulary in context.
strategy|策略|A useful strategy is to check your answers.
feedback|反馈|Specific feedback helps learners improve.
concentrate|专注|Find a quiet place to concentrate.
comprehension|理解|The task checks reading comprehension.`,
  环境与科学: `environment|环境|Protecting the environment requires cooperation.
sustainable|可持续的|The city supports sustainable transport.
renewable|可再生的|Wind is a renewable source of energy.
emission|排放|The new engine produces lower emissions.
conservation|保护|Water conservation starts with small changes.
biodiversity|生物多样性|Forests support rich biodiversity.
climate|气候|Climate affects local agriculture.
habitat|栖息地|The wetland provides a habitat for birds.
pollution|污染|Public transport can reduce pollution.
recycle|回收利用|We recycle paper and glass.
resource|资源|Clean water is a valuable resource.
solar|太阳的|Solar panels provide electricity.
species|物种|Several species live in the river.
temperature|温度|The temperature falls after sunset.
experiment|实验|The experiment tested a simple idea.
hypothesis|假设|The results supported the hypothesis.
observation|观察|Careful observation is essential in science.
measurement|测量|Repeat the measurement three times.
efficient|高效的|The system is more efficient than before.
alternative|替代选择|Cycling is an alternative to driving.`,
  社会与城市: `community|社区|The community opened a shared garden.
population|人口|The population has grown steadily.
infrastructure|基础设施|The city invests in transport infrastructure.
transport|交通运输|Public transport connects the suburbs.
urban|城市的|Urban parks provide space for exercise.
rural|农村的|Many rural areas need better internet access.
resident|居民|Every resident can use the library.
facility|设施|The sports facility is open daily.
accessibility|可及性|Accessibility is important in public buildings.
congestion|拥堵|Bus lanes can reduce traffic congestion.
pedestrian|行人|The street is safer for pedestrians.
volunteer|志愿者|A volunteer welcomed the visitors.
participate|参与|Students can participate in the survey.
policy|政策|The policy encourages energy saving.
benefit|好处|Regular exercise has many benefits.
challenge|挑战|Finding enough time is a common challenge.
cooperation|合作|The project depends on cooperation.
opportunity|机会|The workshop offers an opportunity to learn.
diversity|多样性|The festival celebrates cultural diversity.
perspective|观点|Consider the issue from another perspective.`,
  工作与科技: `technology|技术|Technology changes the way we communicate.
innovation|创新|Innovation can solve practical problems.
device|设备|Turn off your device during the test.
digital|数字的|The library provides digital resources.
privacy|隐私|The app protects personal privacy.
security|安全|Strong passwords improve security.
communication|交流|Clear communication prevents mistakes.
collaboration|协作|Online tools support collaboration.
productivity|生产效率|Short breaks may improve productivity.
flexible|灵活的|The course offers a flexible timetable.
employment|就业|The report examines employment trends.
qualification|资格|The job requires a teaching qualification.
experience|经验|Practical experience is valuable.
responsibility|责任|Every team member has a responsibility.
professional|专业的|She asked for professional advice.
deadline|截止日期|Check the deadline before you start.
budget|预算|The team works within a small budget.
income|收入|Transport costs take up part of his income.
investment|投资|Education is a long-term investment.
entrepreneur|创业者|The entrepreneur started a small company.`,
  健康与生活: `nutrition|营养|Good nutrition supports healthy growth.
balanced|均衡的|A balanced diet includes vegetables.
physical|身体的|Physical activity improves fitness.
mental|精神的|Sleep is important for mental health.
wellbeing|身心健康|Social contact supports wellbeing.
routine|惯例|A regular routine helps me study.
leisure|休闲|Reading is a popular leisure activity.
consumption|消耗；消费|The campaign aims to reduce sugar consumption.
prevention|预防|Prevention is better than treatment.
recovery|恢复|Rest is essential for recovery.
stress|压力|Planning ahead can reduce stress.
moderate|适度的|Moderate exercise is suitable for many people.
habit|习惯|Reviewing words daily is a useful habit.
awareness|意识|The poster raises awareness of healthy eating.
quality|质量|The quality of sleep matters.
quantity|数量|We measured the quantity of water used.
proportion|比例|A large proportion of students walk to class.
increase|增加|The number will increase gradually.
decline|下降|The chart shows a decline in sales.
comparison|比较|The comparison reveals a clear difference.`,
};
const phonetics = require("./phonetics.json");
let words = [];
for (const [topic, lines] of Object.entries(groups))
  for (const line of lines.split("\n")) {
    let [word, meaning, example] = line.split("|");
    words.push({
      id: "w_" + word,
      word,
      phonetic: phonetics[word],
      phoneticLocale: "en-US",
      phoneticSource: "open-dict-data/ipa-dict (MIT)",
      meaning,
      example,
      topic,
      source: "项目自编词条与例句",
      audio: "/assets/audio/" + word + ".mp3",
    });
  }
function q(id, type, prompt, answers, explanation, options, maxWords) {
  return {
    id,
    type,
    prompt,
    answers,
    explanation,
    ...(options ? { options } : {}),
    ...(maxWords ? { maxWords } : {}),
  };
}
const lessons = [
  {
    id: "r_garden",
    kind: "reading",
    title: "A garden above the city",
    subtitle: "屋顶花园与城市降温",
    topic: "环境",
    minutes: 8,
    passage: `On a busy street in Northbridge, a former office roof has become a garden. The project began in 2021 when residents asked for a place to grow vegetables. Engineers first checked the building and added a waterproof layer. Lightweight soil was then placed in raised beds. The design included a tank that collects rainwater, although gardeners still need tap water during long dry periods.\n\nThe garden is managed by thirty volunteers. Each volunteer works for two hours a week, and local students visit once a month to learn about plants. Produce is divided among the volunteers rather than sold to shops. The group deliberately avoids growing large trees because the roof cannot support their weight.\n\nResearchers compared the roof with a nearby roof without plants. During one week in July, the planted surface was cooler in the afternoon. However, the researchers did not measure the temperature inside either building. They therefore warned against assuming that the garden had reduced indoor cooling costs.\n\nThe garden's most visible benefit has been social. Residents who had never spoken to one another now plan planting sessions together. The council is considering a second project, but no site has yet been chosen.`,
    questions: [
      q(
        "q1",
        "single",
        "What happened before soil was added?",
        ["B"],
        "第二句之后说明工程师先检查建筑并增加防水层。",
        [
          "A. Vegetables were sold",
          "B. Engineers checked the building",
          "C. Students visited",
        ],
      ),
      q(
        "q2",
        "tfng",
        "The garden always relies entirely on rainwater.",
        ["FALSE"],
        "干旱期仍需要自来水。",
        ["TRUE", "FALSE", "NOT GIVEN"],
      ),
      q(
        "q3",
        "blank",
        "How many volunteers manage the garden? Write ONE WORD or a number.",
        ["thirty", "30"],
        "第二段开头：thirty volunteers。",
        null,
        1,
      ),
      q(
        "q4",
        "tfng",
        "Indoor cooling costs were lower after the project.",
        ["NOT GIVEN"],
        "没有测量室内温度或制冷费用，不能判断。",
        ["TRUE", "FALSE", "NOT GIVEN"],
      ),
      q(
        "q5",
        "multi",
        "Which TWO statements are supported?",
        ["A", "C"],
        "收获分给志愿者；新项目地点未决定。",
        [
          "A. Volunteers share the produce",
          "B. Large trees are planted",
          "C. A second location is undecided",
          "D. Shops buy all the food",
        ],
      ),
    ],
  },
  {
    id: "r_memory",
    kind: "reading",
    title: "Remembering through retrieval",
    subtitle: "主动回忆与学习安排",
    topic: "教育",
    minutes: 8,
    passage: `Many students highlight notes and read them repeatedly. This makes the material feel familiar, but familiarity is not the same as being able to recall it without help. In retrieval practice, students close the book and try to explain an idea or answer a question from memory. They then check the original source and correct errors.\n\nA college study compared two groups learning unfamiliar words. Both groups spent the same total time studying. One group repeated the list in a single session. The other group returned to the words over several days and tested themselves before looking at the meanings. In a test one week later, the second group remembered more words. The study did not examine pronunciation.\n\nSpacing practice can make learning feel harder because some forgetting occurs between sessions. This difficulty can be useful when the learner can still retrieve the answer. If a word has been completely forgotten, the learner needs to see the meaning again and use a shorter interval next time. There is no single interval that is ideal for every learner and every task.\n\nDigital tools can record review dates and suggest the next session. They are most helpful when students report their understanding honestly. Pressing the easiest rating simply to finish a list quickly prevents the tool from identifying words that need more practice.`,
    questions: [
      q(
        "q1",
        "single",
        "What does retrieval practice involve?",
        ["C"],
        "先不看书回忆，再核对来源。",
        [
          "A. Copying notes only",
          "B. Highlighting every sentence",
          "C. Recalling before checking",
        ],
      ),
      q(
        "q2",
        "tfng",
        "Both groups spent equal total time studying.",
        ["TRUE"],
        "第二段明确 same total time。",
        ["TRUE", "FALSE", "NOT GIVEN"],
      ),
      q(
        "q3",
        "tfng",
        "The spaced group pronounced words more accurately.",
        ["NOT GIVEN"],
        "研究未考察发音。",
        ["TRUE", "FALSE", "NOT GIVEN"],
      ),
      q(
        "q4",
        "blank",
        "The final test was conducted one ____ later. ONE WORD.",
        ["week"],
        "one week later。",
        null,
        1,
      ),
      q(
        "q5",
        "single",
        "What should a learner do after completely forgetting a word?",
        ["A"],
        "复习释义并缩短间隔。",
        [
          "A. Review it sooner",
          "B. Remove it permanently",
          "C. Always choose the easiest rating",
        ],
      ),
    ],
  },
  {
    id: "r_library",
    kind: "reading",
    title: "The library after sunset",
    subtitle: "图书馆服务与需求调查",
    topic: "社会",
    minutes: 8,
    passage: `Riverton College has extended the opening hours of its main library. Until last year, the building closed at eight in the evening. It now remains open until midnight on weekdays, while weekend hours have not changed. The decision followed a survey in which students requested more quiet study space after evening classes.\n\nThe extended hours apply only to the ground floor. The book collection upstairs closes at the usual time, but students can collect reserved books from lockers near the entrance. Librarians answer questions online until ten; after that, security staff supervise the building but do not provide research advice.\n\nTo reduce energy use, lights in empty rooms switch off automatically. A trial showed that students sometimes remained very still while reading, so sensors failed to detect them. Staff increased the delay before lights switched off and added manual controls. The problem became less frequent, although it did not disappear entirely.\n\nDuring the first month, most late visitors used individual desks. Group rooms were less popular. The college plans to review use after a full term before deciding whether to change the arrangement. The report does not give the cost of employing security staff.`,
    questions: [
      q(
        "q1",
        "blank",
        "The library now closes at ____ on weekdays. ONE WORD.",
        ["midnight"],
        "第一段指出工作日午夜关闭。",
        null,
        1,
      ),
      q(
        "q2",
        "tfng",
        "Weekend opening hours were extended.",
        ["FALSE"],
        "周末时间未变。",
        ["TRUE", "FALSE", "NOT GIVEN"],
      ),
      q(
        "q3",
        "single",
        "Where can students collect reserved books late at night?",
        ["B"],
        "入口附近的 lockers。",
        ["A. Upstairs", "B. Entrance lockers", "C. Security office"],
      ),
      q(
        "q4",
        "tfng",
        "The report provides the cost of security staff.",
        ["FALSE"],
        "最后一句明确没有提供。",
        ["TRUE", "FALSE", "NOT GIVEN"],
      ),
      q(
        "q5",
        "multi",
        "Which TWO changes addressed the lighting problem?",
        ["A", "D"],
        "增加关灯延时及手动控制。",
        [
          "A. Longer delay",
          "B. Removing all sensors",
          "C. Closing the rooms",
          "D. Manual controls",
        ],
      ),
    ],
  },
  {
    id: "l_library",
    kind: "listening",
    title: "Joining the community library",
    subtitle: "图书馆办卡信息",
    topic: "日常",
    minutes: 5,
    transcript: `Welcome to the community library. To join, please complete the online form before your first visit. You need to bring a photo identification card and proof of your current address. Membership is free for local residents. You can borrow up to six books at a time and keep them for three weeks. If you need more time, renew them online, unless another reader has reserved them. The library opens at nine on weekdays and ten on Saturdays. It is closed on Sundays. Our weekly reading group meets on Thursday at six in the evening, in the room beside the entrance. You do not need to book a place for that group. For help with computers, however, you must make an appointment. Please call the library rather than sending an email to arrange a computer session.`,
    questions: [
      q(
        "q1",
        "blank",
        "Maximum books per member: ____ . ONE WORD or a number.",
        ["six", "6"],
        "录音：up to six books。",
        null,
        1,
      ),
      q(
        "q2",
        "blank",
        "Loan period: ____ weeks. ONE WORD or a number.",
        ["three", "3"],
        "录音：three weeks。",
        null,
        1,
      ),
      q(
        "q3",
        "single",
        "When does the reading group meet?",
        ["B"],
        "Thursday at six in the evening。",
        ["A. Saturday morning", "B. Thursday evening", "C. Sunday afternoon"],
      ),
      q(
        "q4",
        "single",
        "How should you arrange computer help?",
        ["A"],
        "call the library rather than sending an email。",
        [
          "A. Call the library",
          "B. Send an email",
          "C. Arrive without booking",
        ],
      ),
    ],
  },
  {
    id: "l_trip",
    kind: "listening",
    title: "A coastal field trip",
    subtitle: "海岸考察行程",
    topic: "校园",
    minutes: 5,
    transcript: `Here are the arrangements for Friday's coastal field trip. We will meet outside the science building at eight fifteen. The bus will leave fifteen minutes later, so please do not be late. Bring a notebook, a pencil and a waterproof jacket. You do not need to bring measuring equipment because the department will provide it. In the morning we will observe birds near the river mouth. After lunch we will measure the amount of litter on three sections of the beach. We had planned to collect water samples, but that activity has been cancelled. Lunch is not included, so bring your own food. The cafe at the beach will be closed for repairs. We expect to return to college at four thirty. If the weather becomes unsafe, the trip will be postponed, not moved indoors. I will email everyone the evening before if the plan changes.`,
    questions: [
      q(
        "q1",
        "single",
        "What time does the bus leave?",
        ["B"],
        "8:15集合，15分钟后8:30出发。",
        ["A. 8:15", "B. 8:30", "C. 9:00"],
      ),
      q(
        "q2",
        "blank",
        "Students should bring a waterproof ____ . ONE WORD.",
        ["jacket"],
        "waterproof jacket。",
        null,
        1,
      ),
      q(
        "q3",
        "single",
        "Which activity is cancelled?",
        ["C"],
        "collect water samples已取消。",
        [
          "A. Observing birds",
          "B. Measuring litter",
          "C. Collecting water samples",
        ],
      ),
      q(
        "q4",
        "tfng",
        "Lunch will be provided by the department.",
        ["FALSE"],
        "bring your own food。",
        ["TRUE", "FALSE", "NOT GIVEN"],
      ),
    ],
  },
  {
    id: "l_centre",
    kind: "listening",
    title: "Changes at the sports centre",
    subtitle: "运动中心设施更新",
    topic: "生活",
    minutes: 5,
    transcript: `Thank you for attending this meeting about the sports centre. The swimming pool will close on Monday for maintenance and reopen on Thursday. The gym will remain open throughout the week, but visitors must use the side entrance while work is taking place. We are introducing a new beginners' yoga class on Wednesday evenings. Each session lasts forty five minutes and costs eight pounds. Places are limited to twelve people, so booking is essential. Students receive a discount on monthly gym membership, but the discount does not apply to individual classes. We have also installed bicycle parking behind the building. Cars must still be parked in the college car park. Finally, our new website will launch next month. Until then, bookings should be made at reception, not through the old website.`,
    questions: [
      q(
        "q1",
        "blank",
        "The pool reopens on ____ . ONE WORD.",
        ["Thursday"],
        "reopen on Thursday。",
        null,
        1,
      ),
      q(
        "q2",
        "blank",
        "Yoga session length: ____ minutes. NO MORE THAN TWO WORDS or a number.",
        ["forty five", "forty-five", "45"],
        "forty five minutes。",
        null,
        2,
      ),
      q(
        "q3",
        "single",
        "Where can visitors book classes now?",
        ["C"],
        "目前在reception预约。",
        ["A. New website", "B. Old website", "C. Reception"],
      ),
      q(
        "q4",
        "tfng",
        "Students get a discount on individual yoga classes.",
        ["FALSE"],
        "discount does not apply to individual classes。",
        ["TRUE", "FALSE", "NOT GIVEN"],
      ),
    ],
  },
  {
    id: "w_transport",
    kind: "writing",
    title: "Student transport choices",
    subtitle: "Task 1 · 数据描述",
    topic: "图表",
    minutes: 20,
    targetWords: 150,
    prompt:
      "The table shows how students travelled to one college in 2015 and 2025. Summarise the information by selecting and reporting the main features, and make comparisons where relevant. Write at least 150 words.",
    table: [
      ["方式", "2015", "2025"],
      ["Bus", "40%", "35%"],
      ["Car", "30%", "20%"],
      ["Bicycle", "15%", "30%"],
      ["Walking", "15%", "15%"],
    ],
  },
  {
    id: "w_water",
    kind: "writing",
    title: "Rainwater collection",
    subtitle: "Task 1 · 流程描述",
    topic: "流程",
    minutes: 20,
    targetWords: 150,
    prompt:
      "Describe the process used by a community garden to collect and use rainwater. Summarise the main stages. Write at least 150 words.",
    steps: [
      "Rain falls onto roof",
      "Gutters carry water to a filter",
      "Filter removes leaves and dirt",
      "Water is stored in a tank",
      "A pump supplies irrigation pipes",
      "Plants receive water at ground level",
    ],
  },
  {
    id: "w_online",
    kind: "writing",
    title: "Online or classroom learning?",
    subtitle: "Task 2 · 双边讨论",
    topic: "教育",
    minutes: 40,
    targetWords: 250,
    prompt:
      "Some people believe that university students learn more effectively online, while others think classroom teaching is more beneficial. Discuss both views and give your own opinion. Write at least 250 words.",
  },
  {
    id: "w_city",
    kind: "writing",
    title: "Public transport investment",
    subtitle: "Task 2 · 观点论证",
    topic: "社会",
    minutes: 40,
    targetWords: 250,
    prompt:
      "Governments should spend more money on public transport than on building new roads. To what extent do you agree or disagree? Give reasons and include relevant examples. Write at least 250 words.",
  },
].map((l) => ({
  ...l,
  version: 1,
  source: "项目自编教学样例 · 非雅思官方真题",
  license: "项目原创，可用于本课程演示",
  audio: l.kind === "listening" ? "/assets/audio/" + l.id + ".mp3" : "",
  questions: l.questions || [],
}));
fs.writeFileSync(
  path.join(root, "data/words.json"),
  JSON.stringify(words, null, 2),
);
fs.writeFileSync(
  path.join(root, "data/lessons.json"),
  JSON.stringify(lessons, null, 2),
);
console.log(`Content: ${words.length} words / ${lessons.length} lessons`);
