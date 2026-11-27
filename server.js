const express = require("express");
const cors = require("cors");
const fs = require("fs");
const path = require("path");
const os = require("os");

const app = express();

app.use(cors());
app.use(express.json({ limit: "5mb" }));

const DATA_FOLDER = path.join(
    os.homedir(),
    "EduGuardData"
);

fs.mkdirSync(DATA_FOLDER, {
    recursive: true
});

const DATA_FILE = path.join(
    DATA_FOLDER,
    "data.json"
);

const QUESTIONS_FILE = path.join(
    DATA_FOLDER,
    "questions.json"
);

const OLD_DATA_FILE = path.join(
    __dirname,
    "data.json"
);

if (!fs.existsSync(DATA_FILE)) {
    if (fs.existsSync(OLD_DATA_FILE)) {
        fs.copyFileSync(OLD_DATA_FILE, DATA_FILE);
    } else {
        fs.writeFileSync(DATA_FILE, "[]");
    }
}

function readJSON(file, fallback) {
    if (!fs.existsSync(file)) {
        return fallback;
    }

    return JSON.parse(
        fs.readFileSync(file, "utf8")
    );
}

function writeJSON(file, data) {
    const temp = file + ".tmp";

    fs.writeFileSync(
        temp,
        JSON.stringify(data, null, 2)
    );

    fs.renameSync(temp, file);
}

function readData() {
    const data = readJSON(DATA_FILE, []);

    if (!Array.isArray(data)) {
        throw new Error("Invalid activity database");
    }

    return data;
}

function defaultExam() {
    return {
        title: "Computer Science Examination",
        duration: 10,
        passingPercentage: 40,
        questions: []
    };
}

function validateExam(body) {
    const title = String(body.title || "").trim();
    const duration = Number(body.duration);
    const passingPercentage = Number(
        body.passingPercentage
    );

    if (!title) {
        throw new Error("Exam title is required");
    }

    if (
        !Number.isInteger(duration) ||
        duration < 1 ||
        duration > 300
    ) {
        throw new Error(
            "Duration must be between 1 and 300 minutes"
        );
    }

    if (
        !Number.isFinite(passingPercentage) ||
        passingPercentage < 0 ||
        passingPercentage > 100
    ) {
        throw new Error("Invalid passing percentage");
    }

    if (
        !Array.isArray(body.questions) ||
        body.questions.length === 0 ||
        body.questions.length > 500
    ) {
        throw new Error(
            "Add between 1 and 500 questions"
        );
    }

    const questions = body.questions.map((q, index) => {
        if (!q || typeof q !== "object") {
            throw new Error(
                "Invalid question " + (index + 1)
            );
        }

        const question = String(
            q.question || ""
        ).trim();

        if (
            !question ||
            !Array.isArray(q.options) ||
            q.options.length !== 4
        ) {
            throw new Error(
                "Invalid question " + (index + 1)
            );
        }

        const options = q.options.map(
            option => String(option ?? "").trim()
        );

        if (options.some(option => !option)) {
            throw new Error(
                "Empty option in question " + (index + 1)
            );
        }

        if (
            q.answer === "" ||
            q.answer === null ||
            q.answer === undefined
        ) {
            throw new Error(
                "Missing answer in question " + (index + 1)
            );
        }

        const answer = Number(q.answer);

        if (
            !Number.isInteger(answer) ||
            answer < 0 ||
            answer > 3
        ) {
            throw new Error(
                "Invalid answer in question " + (index + 1)
            );
        }

        return {
            question,
            options,
            answer
        };
    });

    return {
        title,
        duration,
        passingPercentage,
        questions,
        updatedAt: new Date().toISOString()
    };
}

app.get("/", (req, res) => {
    res.json({
        message: "EduGuard AI Backend Running"
    });
});

app.post("/save-exam", (req, res) => {
    try {
        const data = readData();

        const record = {
            student:
                typeof req.body.student === "string"
                    ? req.body.student.trim() || "Unknown"
                    : "Unknown",

            event: String(
                req.body.event || "Activity"
            ),

            details: String(
                req.body.details || ""
            ),

            time: new Date().toLocaleString("en-IN")
        };

        data.push(record);

        writeJSON(DATA_FILE, data);

        res.json({
            success: true,
            record
        });

    } catch (error) {
        console.error(error);

        res.status(500).json({
            success: false,
            message: "Unable to save activity"
        });
    }
});

app.get("/exams", (req, res) => {
    try {
        res.json(readData());
    } catch (error) {
        res.status(500).json({
            message: "Unable to load examination records"
        });
    }
});

app.delete("/clear", (req, res) => {
    try {
        writeJSON(DATA_FILE, []);

        res.json({
            success: true
        });
    } catch (error) {
        res.status(500).json({
            success: false,
            message: "Unable to clear records"
        });
    }
});

app.get("/questions", (req, res) => {
    try {
        const exam = readJSON(
            QUESTIONS_FILE,
            defaultExam()
        );

        res.json(exam);

    } catch (error) {
        res.status(500).json({
            message: "Unable to load questions"
        });
    }
});

app.post("/questions", (req, res) => {
    let exam;

    try {
        exam = validateExam(req.body);
    } catch (error) {
        return res.status(400).json({
            success: false,
            message: error.message
        });
    }

    try {
        writeJSON(QUESTIONS_FILE, exam);

        res.json({
            success: true,
            message: "Examination published successfully",
            totalQuestions: exam.questions.length
        });

    } catch (error) {
        res.status(500).json({
            success: false,
            message: "Unable to publish examination"
        });
    }
});

app.listen(5000, () => {
    console.log(
        "EduGuard AI Server running on port 5000"
    );

    console.log(
        "Activity Database:",
        DATA_FILE
    );

    console.log(
        "Question Database:",
        QUESTIONS_FILE
    );
});