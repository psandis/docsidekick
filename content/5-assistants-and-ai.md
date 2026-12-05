# Assistants and AI

## Using it from an AI assistant

Q: Can an AI assistant search my documents?
Q: What is the MCP connection?
Q: Can I connect it to my AI tool?

Yes, through MCP, the Model Context Protocol. It is an open standard, so an assistant that supports it can search and read the documents with tools that change nothing. Run node tools/connect.js in the project folder: it prints what to copy to your assistant. The passages the assistant reads are sent to whoever runs its model.

## Letting a model word the answers

Q: Can a language model write the answers?
Q: How do I plug in a language model?

Yes, if you set it up, and it is not needed: by default answers are quoted from your documents. In the settings of your computer you can choose a model running on your own computer, or a service that offers the same kind of interface. A service receives your question and the found passages and may cost money.
