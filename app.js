const {format, isValid} = require('date-fns')

const express = require('express')
const {open} = require('sqlite')
const sqlite3 = require('sqlite3')
const path = require('path')

const databasePath = path.join(__dirname, 'todoApplication.db')

const app = express()

app.use(express.json())

let database = null

const initializeDbAndServer = async () => {
  try {
    database = await open({
      filename: databasePath,
      driver: sqlite3.Database,
    })

    app.listen(3000, () =>
      console.log('Server Running at http://localhost:3000/'),
    )
  } catch (error) {
    console.log(`DB Error: ${error.message}`)
    process.exit(1)
  }
}

initializeDbAndServer()

const hasPriorityProperty = requestQuery => {
  return requestQuery.priority !== undefined
}

const hasStatusProperty = requestQuery => {
  return requestQuery.status !== undefined
}

const hasPriorityAndStatusProperties = requestQuery => {
  return (
    requestQuery.priority !== undefined && requestQuery.status !== undefined
  )
}

const hasCategoryAndStatusProperties = requestQuery => {
  return (
    requestQuery.category !== undefined && requestQuery.status !== undefined
  )
}

const hasCategoryProperty = requestQuery => {
  return requestQuery.category !== undefined
}

const hasCategoryAndPriorityProperties = requestQuery => {
  return (
    requestQuery.category !== undefined && requestQuery.priority !== undefined
  )
}

const convertDbObjectToResponseObject = dbObject => {
  return {
    id: dbObject.id,
    todo: dbObject.todo,
    priority: dbObject.priority,
    status: dbObject.status,
    category: dbObject.category,
    dueDate: dbObject.due_date,
  }
}

// API 1
app.get('/todos/', async (request, response) => {
  let data = null
  let getTodosQuery = ''
  const {search_q = '', priority, status, category} = request.query

  if (
    status !== undefined &&
    !['TO DO', 'IN PROGRESS', 'DONE'].includes(status)
  ) {
    response.status(400)
    response.send('Invalid Todo Status')
    return
  } else if (
    priority !== undefined &&
    !['HIGH', 'MEDIUM', 'LOW'].includes(priority)
  ) {
    response.status(400)
    response.send('Invalid Todo Priority')
    return
  } else if (
    category !== undefined &&
    !['WORK', 'HOME', 'LEARNING'].includes(category)
  ) {
    response.status(400)
    response.send('Invalid Todo Category')
    return
  }

  switch (true) {
    case hasCategoryAndPriorityProperties(request.query):
      getTodosQuery = `
      SELECT
        *
      FROM
        todo 
      WHERE
        todo LIKE '%${search_q}%'
        AND priority = '${priority}'
        AND category = '${category}';`
      break
    case hasCategoryAndStatusProperties(request.query):
      getTodosQuery = `
      SELECT
        *
      FROM
        todo 
      WHERE
        todo LIKE '%${search_q}%'
        AND status = '${status}'
        AND category = '${category}';`
      break
    case hasPriorityAndStatusProperties(request.query):
      getTodosQuery = `
      SELECT
        *
      FROM
        todo 
      WHERE
        todo LIKE '%${search_q}%'
        AND status = '${status}'
        AND priority = '${priority}';`
      break
    case hasPriorityProperty(request.query):
      getTodosQuery = `
      SELECT
        *
      FROM
        todo 
      WHERE
        todo LIKE '%${search_q}%'
        AND priority = '${priority}';`
      break
    case hasStatusProperty(request.query):
      getTodosQuery = `
      SELECT
        *
      FROM
        todo 
      WHERE
        todo LIKE '%${search_q}%'
        AND status = '${status}';`
      break
    case hasCategoryProperty(request.query):
      getTodosQuery = `
      SELECT
        *
      FROM
        todo 
      WHERE
        todo LIKE '%${search_q}%'
        AND category = '${category}';`
      break
    default:
      getTodosQuery = `
      SELECT
        *
      FROM
        todo 
      WHERE
        todo LIKE '%${search_q}%';`
  }

  data = await database.all(getTodosQuery)
  response.send(data.map(each => convertDbObjectToResponseObject(each)))
})

//API 2
app.get('/todos/:todoId/', async (request, response) => {
  const {todoId} = request.params

  const getTodoQuery = `
    SELECT
      *
    FROM
      todo
    WHERE
      id = ${todoId};`
  const todo = await database.get(getTodoQuery)
  response.send(convertDbObjectToResponseObject(todo))
})

// API 3
app.get('/agenda/', async (request, response) => {
  let {date} = request.query

  if (date !== undefined && !isValid(new Date(date))) {
    response.status(400)
    response.send('Invalid Due Date')
    return
  }
  date = format(new Date(date), 'yyyy-MM-dd')
  const getTodoQuery = `
    SELECT
      *
    FROM
      todo
    WHERE
      due_date = '${date}';`
  const todo = await database.all(getTodoQuery)
  response.send(todo.map(each => convertDbObjectToResponseObject(each)))
})

// API 4
app.post('/todos/', async (request, response) => {
  const {id, todo, priority, status, category, dueDate} = request.body
  if (
    status !== undefined &&
    !['TO DO', 'IN PROGRESS', 'DONE'].includes(status)
  ) {
    response.status(400)
    response.send('Invalid Todo Status')
    return
  } else if (
    priority !== undefined &&
    !['HIGH', 'MEDIUM', 'LOW'].includes(priority)
  ) {
    response.status(400)
    response.send('Invalid Todo Priority')
    return
  } else if (
    category !== undefined &&
    !['WORK', 'HOME', 'LEARNING'].includes(category)
  ) {
    response.status(400)
    response.send('Invalid Todo Category')
    return
  } else if (dueDate !== undefined && !isValid(new Date(dueDate))) {
    response.status(400)
    response.send('Invalid Due Date')
    return
  }
  const formattedDueDate = format(new Date(dueDate), 'yyyy-MM-dd')
  const postTodoQuery = `
    INSERT INTO
      todo (id, todo, priority, status, category, due_date)
    VALUES
      (${id}, '${todo}', '${priority}', '${status}', '${category}', '${formattedDueDate}');`
  const dbResponse = await database.run(postTodoQuery)
  const todoId = dbResponse.lastID

  response.send('Todo Successfully Added')
})
// API 5
app.put('/todos/:todoId/', async (request, response) => {
  const {todoId} = request.params
  let updateColumn = ''
  const requestBody = request.body

  switch (true) {
    case requestBody.status !== undefined:
      updateColumn = 'Status'
      break
    case requestBody.priority !== undefined:
      updateColumn = 'Priority'
      break
    case requestBody.todo !== undefined:
      updateColumn = 'Todo'
      break
    case requestBody.category !== undefined:
      updateColumn = 'Category'
      break
    case requestBody.dueDate !== undefined:
      updateColumn = 'Due Date'
      break
  }
  const previousTodoQuery = `
    SELECT
      *
    FROM
      todo
    WHERE 
      id = ${todoId};`
  const previousTodo = await database.get(previousTodoQuery)

  const {
    todo = previousTodo.todo,
    priority = previousTodo.priority,
    status = previousTodo.status,
    category = previousTodo.category,
    dueDate = previousTodo.dueDate,
  } = request.body
  if (
    status !== undefined &&
    !['TO DO', 'IN PROGRESS', 'DONE'].includes(status)
  ) {
    response.status(400)
    response.send('Invalid Todo Status')
    return
  } else if (
    priority !== undefined &&
    !['HIGH', 'MEDIUM', 'LOW'].includes(priority)
  ) {
    response.status(400)
    response.send('Invalid Todo Priority')
    return
  } else if (
    category !== undefined &&
    !['WORK', 'HOME', 'LEARNING'].includes(category)
  ) {
    response.status(400)
    response.send('Invalid Todo Category')
    return
  } else if (dueDate !== undefined && !isValid(new Date(dueDate))) {
    response.status(400)
    response.send('Invalid Due Date')
    return
  }
  const updateTodoQuery = `
    UPDATE
      todo
    SET
      todo='${todo}',
      priority='${priority}',
      status='${status}',
      category='${category}',
      due_date='${dueDate}'
    WHERE
      id = ${todoId};`

  await database.run(updateTodoQuery)
  response.send(`${updateColumn} Updated`)
})

// API 6
app.delete('/todos/:todoId/', async (request, response) => {
  const {todoId} = request.params
  const deleteTodoQuery = `
  DELETE FROM
    todo
  WHERE
    id = ${todoId};`

  await database.run(deleteTodoQuery)
  response.send('Todo Deleted')
})

module.exports = app
