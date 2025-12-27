const fs = require('fs')
const Tour = require('./../models/tourModel')
const APIFeatures = require('./../utils/apiFeatures')
const catchAsync = require('../utils/catchAsync')
const AppError = require('../utils/appError')


// const tours = JSON.parse(fs.readFileSync(`${__dirname}/../dev-data/data/tours-simple.json`, 'utf-8'))

// exports.checkID = (req,res,next,val) => {
//     console.log(`Tour id is: ${val}`)
//     if(req.params.id * 1 > tours.length) {
//         return res.status(404).json({
//             status: "fail",
//             message: "Invalid ID"
//         })
//     }
//     next()
// }

// exports.checkBodyMiddleware = (req, res, next) => {
//     if(!req.body.name || !req.body.price) {
//         return res.status(400).json({
//             status: "fail",
//             message: "Missing name or price"
//         })
//     }
//     next()
// }



exports.aliasTopTours = (req, res, next) => {
    req.query.limit = '5',
        req.query.sort = '-ratingsAverage, price'
    req.query.fields = 'name,price,ratingsAverage,summary,difficulty'
    next()
}

exports.getTourStats = catchAsync(async (req,res,next) => {
        const stats = await Tour.aggregate([
            {$match: { ratingsAverage : { $gte: 4.5}}},
            { $group : {
                _id: {$toUpper: '$difficulty'},
                numRatings: {$sum: '$ratingsQuantity'},
                avgRating: {$avg: '$ratingsAverage'},
                avgPrice: {$avg: '$price'},
                minPrice: {$min: '$price'},
                maxPrice: {$max: '$price'},
                numTours: {$sum: 1}
            }},
            {$sort: {avgPrice: 1}},
            // cd {$match: {_id: { $ne: 'EASY'}}}
        ])
        res.status(200).json({
            status: 'success',
            data: {
                stats
            }
        }) 
})

exports.getMonthlyPlan = catchAsync(async (req, res, next) => {
    
        const year  = req.params.year * 1
        const plan = await Tour.aggregate([

            {
                $unwind: '$startDates'
            },
            {
                $match: { startDates: { $gte: new Date(`${year}-01-01`), $lte: new Date(`${year}-12-31`) } }
            },
            {
                $group: {
                    _id: { $month: '$startDates' },
                    numTourStarts: { $sum: 1 },
                    tours: { $push: '$name' }
                }
            },
            { $addFields: { month: '$_id' } },
            {
                $project: {
                    _id: 0
                }
            },
            {
                $sort: { numTourStarts: -1 }
            },
            {
                $limit: 12
            }
           
        ])

        res.status(200).json({
            status: 'success',
            data: {
                plan
            }
        })

    
})

exports.getAllTours = catchAsync(async (req, res, next) => {

        // BUILD QUERY
        // 1A) Filtering
        // const queryObj = {...req.query}
        // const excludedFields = ['page', 'sort', 'limit', 'fields', 'search']
        // excludedFields.forEach(el => delete queryObj[el])
        // console.log(req.query)

        // // 1B) Advanced Filtering
        // let queryStr = JSON.stringify(queryObj)
        // queryStr = queryStr.replace(/\b(gte|gt|lte|lt)\b/g, match => `$${match}`)

        // let query = Tour.find(JSON.parse(queryStr))

        // 2) Sorting
        // if(req.query.sort) {
        //     const sortBy = req.query.sort.split(',').join(' ')
        //     query = query.sort(sortBy)
        // }else {
        //     query = query.sort('_id')
        // }

        // 3) Field Limiting

        // if(req.query.fields) {
        //     const fields = req.query.fields.split(',').join(' ')
        //     query = query.select(fields)
        // } else {
        //     query = query.select('-__v')
        // }

        // 4) Pagination
        // const page = req.query.page * 1 || 1
        // const limit = req.query.limit * 1 || 100
        // const skip = (page - 1) * limit

        // query = query.skip(skip).limit(limit)

        // if(req.query.page) {
        //     const numTours = await Tour.countDocuments()
        //     if(skip >= numTours) throw new Error('This page does not exist')
        // }

        // 5) Searching - Search across multiple fields
        // if(req.query.search) {
        //     const searchRegex = { $regex: req.query.search, $options: 'i' };
        //     query = query.find({
        //         $or: [
        //             { name: searchRegex },
        //             { summary: searchRegex },
        //             { description: searchRegex },
        //             { difficulty: searchRegex }
        //         ]
        //     });
        // }


        // EXECUTE QUERY
        const features = new APIFeatures(Tour.find(), req.query).filter().sort().limitFields().paginate()
        const tours = await features.query

        res.status(200).json({
            status: 'success',
            requestedAt: req.requestTime,
            results: tours.length,
            data: {
                tours
            }
        })
})

// Working version i understand before catchAsync
// exports.getTour = async (req, res) => {
//     try {
//         const tour = await Tour.findById(req.params.id)
//         res.status(200).json({
//             status: 'success',
//             requestedAt: req.requestTime,

//             data: {
//                 tour
//             }
//         })
//     } catch (err) {
//         res.status(404).json({
//             status: "fail",
//             message: "No Tours"
//         })
//     }
// }

exports.getTour = catchAsync(async (req, res, next) => {
        const tour = await Tour.findById(req.params.id)


        if(!tour) {
            return next(new AppError('No tour found with that ID', 404))
        }

        res.status(200).json({
            status: 'success',
            requestedAt: req.requestTime,

            data: {
                tour
            }
        })  
})

exports.createTour = catchAsync(async (req, res, next) => {
        const newTour = await Tour.create(req.body)
        res.status(201).json({
            status: 'success',
            data: {
                tour: newTour
            }
        }) 
})

exports.updateTour = catchAsync(async (req, res, next) => {

        const tour = await Tour.findByIdAndUpdate(req.params.id, req.body, {
            new: true,
            runValidators: true
        })

         if(!tour) {
            return next(new AppError('No tour found with that ID', 404))
        }

        res.status(200).json({
            status: "success",
            data: {
                tour
            }
        })
    })

exports.deleteTour = catchAsync(async (req, res, next) => {
    
        const tour = await Tour.findByIdAndDelete(req.params.id)

         if(!tour) {
            return next(new AppError('No tour found with that ID', 404))
        }

        res.status(204).json({
            status: "success",
            data: null
        })
    

})
